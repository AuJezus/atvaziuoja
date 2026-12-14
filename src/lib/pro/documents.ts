import { and, desc, eq, max } from "drizzle-orm";
import { db } from "@/db";
import {
  proDocuments,
  type Pro,
  type ProDocument,
  type ProDocumentKind,
  type ProDocumentSeller,
} from "@/db/schema";

export const DOCS_PATH = "/darbastalis/dokumentai";

/** Quotes and receipts have fixed series; the invoice series is the pro's. */
export const QUOTE_SERIES = "SAM";
export const RECEIPT_SERIES = "PPK";
export const DEFAULT_INVOICE_SERIES = "SF";

export { UNITS } from "@/lib/pro/units";

export const KIND_TITLE: Record<ProDocumentKind, string> = {
  quote: "Sąmata",
  invoice: "Sąskaita faktūra",
  receipt: "Pinigų priėmimo kvitas",
};

/** URL values of ?tipas= on the list and the form. */
export const KIND_SLUG = {
  saskaita: "invoice",
  samata: "quote",
  kvitas: "receipt",
} as const satisfies Record<string, ProDocumentKind>;

export function kindFromSlug(slug: string | undefined): ProDocumentKind {
  return slug && slug in KIND_SLUG
    ? KIND_SLUG[slug as keyof typeof KIND_SLUG]
    : "invoice";
}

export function slugOfKind(kind: ProDocumentKind) {
  return kind === "quote"
    ? "samata"
    : kind === "receipt"
      ? "kvitas"
      : "saskaita";
}

/** "SF Nr. 0007" */
export function docNumber(doc: Pick<ProDocument, "series" | "number">) {
  return `${doc.series} Nr. ${String(doc.number).padStart(4, "0")}`;
}

export function sellerSnapshot(pro: Pro): ProDocumentSeller | null {
  if (!pro.seller) return null;
  return {
    legalName: pro.seller.legalName,
    certNo: pro.seller.certNo,
    address: pro.seller.address,
    phone: pro.phone,
    email: pro.email,
    iban: pro.seller.iban,
    bank: pro.seller.bank,
  };
}

export function seriesFor(pro: Pro, kind: ProDocumentKind) {
  if (kind === "quote") return QUOTE_SERIES;
  if (kind === "receipt") return RECEIPT_SERIES;
  return pro.seller?.invoiceSeries || DEFAULT_INVOICE_SERIES;
}

/** Next free number in a series; voided documents keep their numbers. */
export async function nextNumber(pro: Pro, kind: ProDocumentKind) {
  const series = seriesFor(pro, kind);
  const [row] = await db
    .select({ last: max(proDocuments.number) })
    .from(proDocuments)
    .where(
      and(
        eq(proDocuments.proId, pro.id),
        eq(proDocuments.kind, kind),
        eq(proDocuments.series, series),
      ),
    );
  const floor = kind === "invoice" ? (pro.seller?.invoiceStart ?? 1) : 1;
  return { series, number: Math.max((row?.last ?? 0) + 1, floor) };
}

export function loadDocuments(proId: string) {
  return db
    .select()
    .from(proDocuments)
    .where(eq(proDocuments.proId, proId))
    .orderBy(desc(proDocuments.createdAt))
    .limit(3000);
}

export async function loadDocument(proId: string, id: string) {
  const [doc] = await db
    .select()
    .from(proDocuments)
    .where(and(eq(proDocuments.id, id), eq(proDocuments.proId, proId)))
    .limit(1);
  return doc ?? null;
}

export async function loadDocumentByToken(token: string) {
  const [doc] = await db
    .select()
    .from(proDocuments)
    .where(eq(proDocuments.publicToken, token))
    .limit(1);
  return doc ?? null;
}

/** Documents that hang off one another: quote → invoice → receipt. */
export function loadChildren(proId: string, parentId: string) {
  return db
    .select()
    .from(proDocuments)
    .where(
      and(eq(proDocuments.proId, proId), eq(proDocuments.parentId, parentId)),
    )
    .orderBy(proDocuments.createdAt);
}

export function loadJobDocuments(proId: string, jobId: string) {
  return db
    .select()
    .from(proDocuments)
    .where(and(eq(proDocuments.proId, proId), eq(proDocuments.jobId, jobId)))
    .orderBy(proDocuments.createdAt);
}

export type DocState =
  | "void"
  | "paid"
  | "overdue"
  | "unpaid"
  | "accepted"
  | "sent";

export function docState(doc: ProDocument, today: string): DocState {
  if (doc.status === "void") return "void";
  if (doc.kind === "invoice") {
    if (doc.paidDate) return "paid";
    return doc.dueDate && doc.dueDate < today ? "overdue" : "unpaid";
  }
  if (doc.kind === "quote") return doc.acceptedAt ? "accepted" : "sent";
  return "paid";
}

export const isUnpaid = (doc: ProDocument) =>
  doc.kind === "invoice" && doc.status === "issued" && !doc.paidDate;
