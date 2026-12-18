"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db } from "@/db";
import {
  pros,
  proClients,
  proDocuments,
  proJobs,
  proJournalEntries,
  type Pro,
  type ProDocument,
  type ProDocumentKind,
} from "@/db/schema";
import { closeOutFromDashboard } from "@/lib/closeout/service";
import { requirePro } from "@/lib/pro/auth";
import { serverTrack, trackPro } from "@/lib/server-analytics";
import {
  DEFAULT_INVOICE_SERIES,
  DOCS_PATH,
  UNITS,
  loadDocument,
  loadDocumentByToken,
  nextNumber,
  sellerSnapshot,
} from "@/lib/pro/documents";
import { roundCash, sumLines } from "@/lib/pro/money";
import { dayKey, isDayKey } from "@/lib/pro/time";

const SETTINGS = "/paskyra/nustatymai";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

function formObject(formData: FormData) {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

/** Only same-site dashboard paths may be used as a "go back to" target. */
function safeBack(value: FormDataEntryValue | null, fallback: string) {
  const path = typeof value === "string" ? value : "";
  return path.startsWith("/paskyra/") ? path : fallback;
}

const withError = (path: string) =>
  `${path}${path.includes("?") ? "&" : "?"}klaida=1`;

const sellerSchema = z.object({
  legalName: z.string().trim().min(3).max(120),
  certNo: z.string().trim().min(3).max(40),
  address: z.string().trim().min(3).max(200),
  iban: z
    .string()
    .transform((value) => value.replace(/\s/g, "").toUpperCase())
    .refine(
      (value) => value === "" || /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(value),
    )
    .transform((value) => value || null),
  bank: optionalText(80),
  invoiceSeries: z
    .string()
    .trim()
    .toUpperCase()
    .transform((value) => value || DEFAULT_INVOICE_SERIES)
    .refine((value) => /^[A-Z0-9ĄČĘĖĮŠŲŪŽ-]{1,10}$/.test(value)),
  invoiceStart: z
    .string()
    .trim()
    .transform((value) => (value === "" ? 1 : Number(value)))
    .refine(
      (value) => Number.isInteger(value) && value >= 1 && value <= 999_999,
    ),
});

export async function saveSellerAction(formData: FormData) {
  const pro = await requirePro();
  const back = safeBack(formData.get("back"), `${SETTINGS}?issaugota=1`);
  const parsed = sellerSchema.safeParse(formObject(formData));
  if (!parsed.success) redirect(`${SETTINGS}?klaida=rekvizitai#rekvizitai`);

  await db
    .update(pros)
    .set({ seller: parsed.data, updatedAt: new Date() })
    .where(eq(pros.id, pro.id));
  trackPro(pro, "pro_seller_saved", { first_time: !pro.seller });
  revalidatePath("/paskyra", "layout");
  redirect(back);
}

const lineSchema = z.object({
  name: z.string().trim().min(1).max(200),
  unit: z.enum(UNITS),
  qty: z.number().positive().max(100_000),
  price: z.number().min(0).max(1_000_000),
});

const documentSchema = z.object({
  kind: z.enum(["quote", "invoice"]),
  clientId: z.string().max(40).optional(),
  buyerName: z.string().trim().min(2).max(160),
  buyerCode: optionalText(40),
  buyerAddress: optionalText(200),
  issueDate: z.string().refine(isDayKey),
  dueDate: z
    .string()
    .refine((value) => value === "" || isDayKey(value))
    .transform((value) => value || null),
  note: optionalText(1000),
  jobId: z.string().max(40).optional(),
  parentId: z.string().max(40).optional(),
  lines: z
    .string()
    .transform((value, ctx) => {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "lines" });
        return z.NEVER;
      }
    })
    .pipe(z.array(lineSchema).min(1).max(60)),
});

/** The unique index on (pro, kind, series, number) settles any race. */
async function insertNumbered(
  pro: Pro,
  kind: ProDocumentKind,
  values: Omit<
    typeof proDocuments.$inferInsert,
    "id" | "proId" | "kind" | "series" | "number" | "publicToken"
  >,
) {
  for (let attempt = 0; ; attempt += 1) {
    const { series, number } = await nextNumber(pro, kind);
    const id = nanoid(12);
    try {
      await db.insert(proDocuments).values({
        ...values,
        id,
        proId: pro.id,
        kind,
        series,
        number,
        publicToken: nanoid(24),
      });
      return id;
    } catch (error) {
      if (attempt >= 4) throw error;
    }
  }
}

export async function createDocumentAction(formData: FormData) {
  const pro = await requirePro();
  const back = safeBack(formData.get("back"), `${DOCS_PATH}/naujas`);
  const seller = sellerSnapshot(pro);
  if (!seller) redirect(`${SETTINGS}#rekvizitai`);

  const parsed = documentSchema.safeParse(formObject(formData));
  if (!parsed.success) redirect(withError(back));
  const data = parsed.data;
  if (data.dueDate && data.dueDate < data.issueDate) redirect(withError(back));

  // An existing client of this pro, or a new entry in their client book.
  let clientId: string | null = null;
  if (data.clientId) {
    const [client] = await db
      .select({ id: proClients.id })
      .from(proClients)
      .where(
        and(eq(proClients.id, data.clientId), eq(proClients.proId, pro.id)),
      )
      .limit(1);
    clientId = client?.id ?? null;
  }
  if (!clientId) {
    const [sameName] = await db
      .select({ id: proClients.id })
      .from(proClients)
      .where(
        and(
          eq(proClients.proId, pro.id),
          sql`lower(${proClients.name}) = ${data.buyerName.toLowerCase()}`,
        ),
      )
      .limit(1);
    clientId = sameName?.id ?? null;
  }
  if (!clientId) {
    clientId = nanoid(12);
    await db.insert(proClients).values({
      id: clientId,
      proId: pro.id,
      name: data.buyerName,
      address: data.buyerAddress,
    });
  }

  let jobId: string | null = null;
  if (data.jobId) {
    const [job] = await db
      .select({ id: proJobs.id })
      .from(proJobs)
      .where(and(eq(proJobs.id, data.jobId), eq(proJobs.proId, pro.id)))
      .limit(1);
    jobId = job?.id ?? null;
  }
  const parent = data.parentId
    ? await loadDocument(pro.id, data.parentId)
    : null;

  const docJobId = jobId ?? parent?.jobId ?? null;
  const id = await insertNumbered(pro, data.kind, {
    clientId,
    jobId: docJobId,
    parentId: parent?.kind === "quote" ? parent.id : null,
    seller,
    buyer: {
      name: data.buyerName,
      code: data.buyerCode,
      address: data.buyerAddress,
    },
    lines: data.lines,
    total: sumLines(data.lines),
    issueDate: data.issueDate,
    dueDate: data.dueDate,
    note: data.note,
  });

  // An invoice for an Atvažiuoja job after the visit means the job is done:
  // the request is closed and the customer is asked for a review.
  if (data.kind === "invoice" && docJobId) {
    await closeOutFromDashboard({
      proId: pro.id,
      jobId: docJobId,
      price: sumLines(data.lines),
      onlyAfterVisit: true,
    });
  }

  trackPro(pro, "pro_document_created", {
    kind: data.kind,
    lines: data.lines.length,
    from_job: Boolean(jobId),
    from_quote: parent?.kind === "quote",
  });
  revalidatePath("/paskyra", "layout");
  redirect(`${DOCS_PATH}/${id}?sukurta=1`);
}

async function ownDocument(formData: FormData) {
  const pro = await requirePro();
  const doc = await loadDocument(pro.id, String(formData.get("id") ?? ""));
  if (!doc) redirect(DOCS_PATH);
  return { pro, doc };
}

/** Cash is rounded to 5 ct and gets a pinigų priėmimo kvitas right away. */
export async function markPaidAction(formData: FormData) {
  const { pro, doc } = await ownDocument(formData);
  const page = `${DOCS_PATH}/${doc.id}`;
  const method = String(formData.get("method") ?? "");
  const date = formData.get("date");
  if (doc.kind !== "invoice" || doc.status !== "issued" || doc.paidDate) {
    redirect(page);
  }
  if (
    (method !== "cash" && method !== "transfer") ||
    !isDayKey(date) ||
    date < doc.issueDate ||
    date > dayKey(Date.now())
  ) {
    redirect(withError(page));
  }

  await db
    .update(proDocuments)
    .set({ paidDate: date, paidMethod: method })
    .where(eq(proDocuments.id, doc.id));

  // Paid work is finished work: close the visit so the pro is not asked again.
  if (doc.jobId) {
    const now = new Date();
    await db
      .update(proJobs)
      .set({ status: "done", price: doc.total, doneAt: now, updatedAt: now })
      .where(
        and(
          eq(proJobs.id, doc.jobId),
          eq(proJobs.proId, pro.id),
          eq(proJobs.status, "scheduled"),
        ),
      );
    await closeOutFromDashboard({
      proId: pro.id,
      jobId: doc.jobId,
      price: doc.total,
    });
  }

  if (method === "cash") {
    await insertNumbered(pro, "receipt", {
      clientId: doc.clientId,
      jobId: doc.jobId,
      parentId: doc.id,
      // The receipt names the seller as on the invoice it pays for.
      seller: doc.seller,
      buyer: doc.buyer,
      lines: [],
      total: roundCash(doc.total),
      issueDate: date,
    });
  }
  trackPro(pro, "pro_document_paid", { kind: doc.kind, method });
  revalidatePath("/paskyra", "layout");
  redirect(page);
}

/** Undo a mistaken "paid": the receipt, if any, is voided, never deleted. */
export async function markUnpaidAction(formData: FormData) {
  const { pro, doc } = await ownDocument(formData);
  if (doc.kind === "invoice" && doc.paidDate) {
    trackPro(pro, "pro_document_unpaid", { kind: doc.kind });
    await voidReceipts(doc);
    await db
      .update(proDocuments)
      .set({ paidDate: null, paidMethod: null })
      .where(eq(proDocuments.id, doc.id));
    revalidatePath("/paskyra", "layout");
  }
  redirect(`${DOCS_PATH}/${doc.id}`);
}

function voidReceipts(invoice: ProDocument) {
  return db
    .update(proDocuments)
    .set({ status: "void" })
    .where(
      and(
        eq(proDocuments.proId, invoice.proId),
        eq(proDocuments.parentId, invoice.id),
        eq(proDocuments.kind, "receipt"),
      ),
    );
}

export async function voidDocumentAction(formData: FormData) {
  const { pro, doc } = await ownDocument(formData);
  // A receipt goes together with its invoice's payment, not on its own.
  if (doc.kind !== "receipt" && doc.status === "issued") {
    trackPro(pro, "pro_document_voided", { kind: doc.kind });
    if (doc.kind === "invoice") await voidReceipts(doc);
    await db
      .update(proDocuments)
      .set({ status: "void", paidDate: null, paidMethod: null })
      .where(eq(proDocuments.id, doc.id));
    revalidatePath("/paskyra", "layout");
  }
  redirect(`${DOCS_PATH}/${doc.id}`);
}

/** The customer's "I agree" on the public quote page; the link is the key. */
export async function acceptQuoteAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const doc = token ? await loadDocumentByToken(token) : null;
  if (!doc) redirect("/");
  if (doc.kind === "quote" && doc.status === "issued" && !doc.acceptedAt) {
    await db
      .update(proDocuments)
      .set({ acceptedAt: new Date() })
      .where(eq(proDocuments.id, doc.id));
    serverTrack(`pro:${doc.proId}`, "quote_accepted", {
      actor: "customer",
      pro_id: doc.proId,
    });
    revalidatePath(`${DOCS_PATH}/${doc.id}`);
  }
  redirect(`/d/${token}`);
}

const journalSchema = z.object({
  date: z.string().refine(isDayKey),
  kind: z.enum(["income", "goods", "other", "taxes"]),
  docType: z.enum(["receipt", "invoice", "other"]),
  docNumber: z.string().trim().max(60),
  content: z.string().trim().min(2).max(200),
  amount: z
    .string()
    .trim()
    .transform((value) => Number(value.replace(",", ".")))
    .refine(
      (value) => Number.isFinite(value) && value > 0 && value <= 1_000_000,
    )
    .transform((value) => Math.round(value * 100) / 100),
  // A compressed JPEG made in the browser; anything else is dropped.
  photo: z
    .string()
    .max(1_400_000)
    .refine(
      (value) =>
        value === "" || /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value),
    )
    .transform((value) => value || null),
});

const JOURNAL = "/paskyra/zurnalas";

const DOC_TYPE_LABEL = {
  receipt: "kasos kvitas",
  invoice: "sąskaita faktūra",
  other: "dokumentas",
} as const;

export async function addJournalEntryAction(formData: FormData) {
  const pro = await requirePro();
  const parsed = journalSchema.safeParse(formObject(formData));
  if (!parsed.success || parsed.data.date > dayKey(Date.now())) {
    redirect(`${JOURNAL}?klaida=1#naujas`);
  }
  const { docType, docNumber, ...entry } = parsed.data;
  // Column 3 of the journal: the document's date, name and number.
  const document = `${entry.date} ${DOC_TYPE_LABEL[docType]}${
    docNumber ? ` Nr. ${docNumber}` : ""
  }`;
  await db
    .insert(proJournalEntries)
    .values({ id: nanoid(12), proId: pro.id, document, ...entry });
  trackPro(pro, "pro_journal_entry_added", {
    type: entry.kind,
    has_photo: Boolean(entry.photo),
  });
  revalidatePath(JOURNAL);
  redirect(`${JOURNAL}?m=${entry.date.slice(0, 4)}&issaugota=1`);
}

export async function setExpenseMethodAction(formData: FormData) {
  const pro = await requirePro();
  const method = formData.get("method");
  if (method === "flat" || method === "actual") {
    await db
      .update(pros)
      .set({ expenseMethod: method, updatedAt: new Date() })
      .where(eq(pros.id, pro.id));
    trackPro(pro, "pro_expense_method_set", { method });
    revalidatePath("/paskyra", "layout");
  }
  redirect(JOURNAL);
}

export async function deleteJournalEntryAction(formData: FormData) {
  const pro = await requirePro();
  const year = String(formData.get("year") ?? "");
  await db
    .delete(proJournalEntries)
    .where(
      and(
        eq(proJournalEntries.id, String(formData.get("id") ?? "")),
        eq(proJournalEntries.proId, pro.id),
      ),
    );
  trackPro(pro, "pro_journal_entry_deleted");
  revalidatePath(JOURNAL);
  redirect(/^\d{4}$/.test(year) ? `${JOURNAL}?m=${year}` : JOURNAL);
}
