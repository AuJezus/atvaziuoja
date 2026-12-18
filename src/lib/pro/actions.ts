"use server";

import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db } from "@/db";
import {
  pros,
  proBlocks,
  proClients,
  proJobs,
  proLoginTokens,
  requests,
} from "@/db/schema";
import { closeOutDone } from "@/lib/closeout/service";
import { notifyProLoginLink, sendProLoginSms } from "@/lib/notifications";
import { normalizeProPhone } from "@/lib/pro-schema";
import { rateLimitAction } from "@/lib/rate-limit";
import { trackPro } from "@/lib/server-analytics";
import {
  EMAIL_LINK_MINUTES,
  PRO_LOGIN_PATH,
  canUseDashboard,
  consumeLoginToken,
  createLoginLink,
  endProSession,
  getCurrentPro,
  requirePro,
} from "@/lib/pro/auth";
import { isDayKey, isTimeValue, vilniusToMs } from "@/lib/pro/time";

const HOME = "/paskyra";

/** A Lithuanian mobile number, as fixers type it. */
const LT_MOBILE = /^(?:\+370|370|8|0)6\d{7}$/;

/** Each request can send an email, so keep guessing and spamming slow. */
const LOGIN_RULES = [
  { limit: 5, windowMs: 10 * 60_000 },
  { limit: 20, windowMs: 24 * 60 * 60_000 },
];

export type LoginLinkState = {
  status: "idle" | "sent" | "error";
  message?: string;
  /** How the link went out, so the form says where to look. */
  by?: "sms";
};

export async function requestLoginLinkAction(
  _prev: LoginLinkState,
  formData: FormData,
): Promise<LoginLinkState> {
  const typed = String(formData.get("email") ?? "").trim();
  const email = typed.toLowerCase();
  const isPhone = LT_MOBILE.test(typed.replace(/[\s\-()]/g, ""));
  if (!isPhone && !z.email().safeParse(email).success) {
    return {
      status: "error",
      message: "Įveskite el. pašto adresą arba telefono numerį.",
    };
  }

  const budget = await rateLimitAction("pro-login", LOGIN_RULES);
  if (!budget.ok) {
    return {
      status: "error",
      message: "Per daug bandymų. Pabandykite šiek tiek vėliau.",
    };
  }

  if (isPhone) {
    const [pro] = await db
      .select()
      .from(pros)
      .where(eq(pros.phone, normalizeProPhone(typed)))
      .limit(1);
    if (pro && canUseDashboard(pro)) {
      // Each text costs money and lands on someone's phone: at most two
      // links may be waiting for one fixer at a time.
      const [{ waiting }] = await db
        .select({ waiting: sql<number>`count(*)` })
        .from(proLoginTokens)
        .where(
          and(
            eq(proLoginTokens.proId, pro.id),
            isNull(proLoginTokens.usedAt),
            gt(
              proLoginTokens.createdAt,
              new Date(Date.now() - EMAIL_LINK_MINUTES * 60_000),
            ),
          ),
        );
      if (Number(waiting) < 2) {
        const link = await createLoginLink(pro.id, EMAIL_LINK_MINUTES * 60_000);
        await sendProLoginSms(pro.phone, link);
        trackPro(pro, "pro_login_link_requested", { via: "sms" });
      }
    }
    return { status: "sent", by: "sms" };
  }

  const [pro] = await db
    .select()
    .from(pros)
    .where(sql`lower(${pros.email}) = ${email}`)
    .limit(1);
  if (pro && canUseDashboard(pro)) {
    const link = await createLoginLink(pro.id, EMAIL_LINK_MINUTES * 60_000);
    await notifyProLoginLink(pro, email, link);
    trackPro(pro, "pro_login_link_requested");
  }
  // Same answer either way, so the form does not reveal who is registered.
  return { status: "sent" };
}

export async function loginWithTokenAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const ok = token ? await consumeLoginToken(token) : false;
  redirect(ok ? HOME : `${PRO_LOGIN_PATH}?klaida=nuoroda`);
}

export async function proLogoutAction() {
  const pro = await getCurrentPro();
  if (pro) trackPro(pro, "pro_logged_out");
  await endProSession();
  redirect(PRO_LOGIN_PATH);
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

const jobSchema = z.object({
  id: z.string().max(40).optional(),
  title: z.string().trim().min(2).max(120),
  clientId: z.string().max(40).optional(),
  clientName: optionalText(120),
  clientPhone: optionalText(30),
  address: optionalText(200),
  day: z.string().optional(),
  time: z.string().optional(),
  durationMin: z.coerce
    .number()
    .int()
    .min(15)
    .max(12 * 60),
  price: z
    .string()
    .trim()
    .transform((value) => value.replace(",", "."))
    .refine(
      (value) =>
        value === "" ||
        (Number.isFinite(Number(value)) &&
          Number(value) >= 0 &&
          Number(value) <= 100_000),
    )
    .transform((value) => (value === "" ? null : Number(value))),
  note: optionalText(2000),
});

function formObject(formData: FormData) {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

async function ownJob(proId: string, id: string) {
  const [job] = await db
    .select()
    .from(proJobs)
    .where(and(eq(proJobs.id, id), eq(proJobs.proId, proId)))
    .limit(1);
  return job;
}

function revalidateDashboard() {
  revalidatePath(HOME, "layout");
}

export async function saveJobAction(formData: FormData) {
  const pro = await requirePro();
  const back = String(formData.get("back") ?? `${HOME}/darbai/naujas`);
  const parsed = jobSchema.safeParse(formObject(formData));
  if (!parsed.success) {
    redirect(`${back}${back.includes("?") ? "&" : "?"}klaida=1`);
  }
  const data = parsed.data;

  const startsAt =
    isDayKey(data.day) && isTimeValue(data.time)
      ? new Date(vilniusToMs(data.day, data.time))
      : null;

  // Either an existing client of this pro, or a new one typed into the form.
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
  if (!clientId && data.clientName) {
    clientId = nanoid(12);
    await db.insert(proClients).values({
      id: clientId,
      proId: pro.id,
      name: data.clientName,
      phone: data.clientPhone,
      address: data.address,
    });
  }

  const values = {
    title: data.title,
    clientId,
    address: data.address,
    startsAt,
    durationMin: data.durationMin,
    price: data.price,
    note: data.note,
    updatedAt: new Date(),
  };

  let id = data.id;
  if (id) {
    const existing = await ownJob(pro.id, id);
    if (!existing) redirect(`${HOME}/darbai`);
    await db
      .update(proJobs)
      .set({ ...values, clientId: clientId ?? existing.clientId })
      .where(eq(proJobs.id, existing.id));
  } else {
    id = nanoid(12);
    await db.insert(proJobs).values({ id, proId: pro.id, ...values });
  }

  trackPro(pro, "pro_job_saved", {
    new: !data.id,
    scheduled: Boolean(startsAt),
    has_price: data.price !== null,
    has_client: Boolean(clientId),
  });
  revalidateDashboard();
  redirect(`${HOME}/darbai/${id}`);
}

export async function completeJobAction(formData: FormData) {
  const pro = await requirePro();
  const job = await ownJob(pro.id, String(formData.get("id") ?? ""));
  if (!job) redirect(`${HOME}/darbai`);

  const raw = String(formData.get("price") ?? "")
    .trim()
    .replace(",", ".");
  const price = raw === "" ? job.price : Number(raw);
  if (
    price !== null &&
    (!Number.isFinite(price) || price < 0 || price > 100_000)
  ) {
    redirect(`${HOME}/darbai/${job.id}?klaida=1`);
  }

  const now = new Date();
  await db
    .update(proJobs)
    .set({ status: "done", price, doneAt: now, updatedAt: now })
    .where(eq(proJobs.id, job.id));
  // A job that came from an Atvažiuoja request closes the request too, and
  // the customer is asked for a review.
  if (job.requestId) {
    try {
      const [request] = await db
        .select()
        .from(requests)
        .where(eq(requests.id, job.requestId))
        .limit(1);
      if (
        request?.proId === pro.id &&
        (request.status === "confirmed" || request.status === "done")
      ) {
        await closeOutDone({ request, price, via: "dashboard" });
      }
    } catch (error) {
      console.error("completeJobAction: close-out failed", error);
    }
  }
  trackPro(pro, "pro_job_completed", {
    from_request: Boolean(job.requestId),
    has_price: price !== null,
  });
  revalidateDashboard();
  redirect(`${HOME}/darbai/${job.id}`);
}

export async function setJobStatusAction(formData: FormData) {
  const pro = await requirePro();
  const job = await ownJob(pro.id, String(formData.get("id") ?? ""));
  const status = String(formData.get("status") ?? "");
  if (!job || (status !== "scheduled" && status !== "cancelled")) {
    redirect(`${HOME}/darbai`);
  }
  // Visits promised through Atvažiuoja are cancelled by the admin only.
  if (status === "cancelled" && job.requestId) {
    redirect(`${HOME}/darbai/${job.id}`);
  }
  await db
    .update(proJobs)
    .set({ status, doneAt: null, updatedAt: new Date() })
    .where(eq(proJobs.id, job.id));
  trackPro(pro, "pro_job_status_set", { status });
  revalidateDashboard();
  redirect(`${HOME}/darbai/${job.id}`);
}

const hoursSchema = z
  .object({
    days: z.array(z.coerce.number().int().min(1).max(7)).min(1).max(7),
    from: z.string().refine(isTimeValue),
    to: z.string().refine(isTimeValue),
  })
  .refine((value) => value.from < value.to);

export async function saveWorkHoursAction(formData: FormData) {
  const pro = await requirePro();
  const parsed = hoursSchema.safeParse({
    days: formData.getAll("days"),
    from: formData.get("from"),
    to: formData.get("to"),
  });
  if (!parsed.success) redirect(`${HOME}/nustatymai?klaida=1`);

  const days = [...new Set(parsed.data.days)].sort();
  await db
    .update(pros)
    .set({
      workHours: { days, from: parsed.data.from, to: parsed.data.to },
      updatedAt: new Date(),
    })
    .where(eq(pros.id, pro.id));
  trackPro(pro, "pro_work_hours_saved", {
    first_time: !pro.workHours,
    days: days.length,
  });
  revalidateDashboard();
  redirect(`${HOME}/nustatymai?issaugota=1`);
}

export async function addBlockAction(formData: FormData) {
  const pro = await requirePro();
  const day = formData.get("day");
  const from = formData.get("from");
  const to = formData.get("to");
  const note = String(formData.get("note") ?? "")
    .trim()
    .slice(0, 120);
  if (!isDayKey(day)) redirect(`${HOME}/kalendorius`);
  const back = `${HOME}/kalendorius?d=${day}`;
  if (!isTimeValue(from) || !isTimeValue(to) || from >= to) {
    redirect(`${back}&klaida=1`);
  }

  await db.insert(proBlocks).values({
    id: nanoid(12),
    proId: pro.id,
    startsAt: new Date(vilniusToMs(day, from)),
    endsAt: new Date(vilniusToMs(day, to)),
    note: note || null,
  });
  trackPro(pro, "pro_block_added");
  revalidateDashboard();
  redirect(back);
}

export async function deleteBlockAction(formData: FormData) {
  const pro = await requirePro();
  const id = String(formData.get("id") ?? "");
  const day = formData.get("day");
  await db
    .delete(proBlocks)
    .where(and(eq(proBlocks.id, id), eq(proBlocks.proId, pro.id)));
  trackPro(pro, "pro_block_deleted");
  revalidateDashboard();
  redirect(`${HOME}/kalendorius${isDayKey(day) ? `?d=${day}` : ""}`);
}

const clientSchema = z.object({
  id: z.string().max(40),
  name: z.string().trim().min(2).max(120),
  phone: optionalText(30),
  email: optionalText(160),
  address: optionalText(200),
  note: optionalText(2000),
});

export async function saveClientAction(formData: FormData) {
  const pro = await requirePro();
  const parsed = clientSchema.safeParse(formObject(formData));
  if (!parsed.success) {
    redirect(`${HOME}/klientai/${String(formData.get("id") ?? "")}?klaida=1`);
  }
  const { id, ...values } = parsed.data;
  await db
    .update(proClients)
    .set(values)
    .where(and(eq(proClients.id, id), eq(proClients.proId, pro.id)));
  trackPro(pro, "pro_client_saved");
  revalidateDashboard();
  redirect(`${HOME}/klientai/${id}?issaugota=1`);
}
