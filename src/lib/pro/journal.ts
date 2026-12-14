import { and, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  proDocuments,
  proJournalEntries,
  type ProJournalKind,
} from "@/db/schema";
import { docNumber } from "@/lib/pro/documents";
import { fromCents, roundCash, toCents } from "@/lib/pro/money";
import { addDays } from "@/lib/pro/time";

export const JOURNAL_PATH = "/darbastalis/zurnalas";

/** Registration for VAT is required above this income in 12 months. */
export const VAT_THRESHOLD = 45_000;

/**
 * A till receipt alone supports an expense only up to this amount with VAT;
 * above it the seller's invoice is needed (VMI guidance on expense documents).
 */
export const RECEIPT_ONLY_LIMIT = 100;

export const JOURNAL_KIND_LABEL: Record<ProJournalKind, string> = {
  income: "Pajamos",
  goods: "Prekės ir medžiagos",
  other: "Kitos veiklos išlaidos",
  taxes: "Mokesčiai ir rinkliavos",
};

export type JournalRow = {
  /** Manual entry id, or null for a line that comes from a paid invoice. */
  entryId: string | null;
  documentId: string | null;
  date: string;
  kind: ProJournalKind;
  document: string;
  content: string;
  amount: number;
  hasPhoto: boolean;
};

/**
 * Income is counted when the money arrives (pinigų principas), which is the
 * rule for individuali veikla that is not registered for VAT.
 */
export async function loadJournal(proId: string, from: string, to: string) {
  const [invoices, entries] = await Promise.all([
    db
      .select()
      .from(proDocuments)
      .where(
        and(
          eq(proDocuments.proId, proId),
          eq(proDocuments.kind, "invoice"),
          eq(proDocuments.status, "issued"),
          isNotNull(proDocuments.paidDate),
          gte(proDocuments.paidDate, from),
          lte(proDocuments.paidDate, to),
        ),
      ),
    db
      // Photos are large; the list only needs to know whether one exists.
      .select({
        id: proJournalEntries.id,
        date: proJournalEntries.date,
        kind: proJournalEntries.kind,
        document: proJournalEntries.document,
        content: proJournalEntries.content,
        amount: proJournalEntries.amount,
        createdAt: proJournalEntries.createdAt,
        hasPhoto: sql<number>`${proJournalEntries.photo} is not null`,
      })
      .from(proJournalEntries)
      .where(
        and(
          eq(proJournalEntries.proId, proId),
          gte(proJournalEntries.date, from),
          lte(proJournalEntries.date, to),
        ),
      ),
  ]);

  const rows: (JournalRow & { order: number })[] = [
    ...invoices.map((doc) => ({
      entryId: null,
      documentId: doc.id,
      date: doc.paidDate!,
      kind: "income" as const,
      document: `${doc.issueDate} sąskaita faktūra ${docNumber(doc)}`,
      content: `${doc.lines[0]?.name ?? "Paslaugos"}${
        doc.lines.length > 1 ? " ir kt." : ""
      }, ${doc.buyer.name}`,
      // Cash is rounded to 5 ct, so the receipt amount is what came in.
      amount: doc.paidMethod === "cash" ? roundCash(doc.total) : doc.total,
      hasPhoto: false,
      order: doc.createdAt.getTime(),
    })),
    ...entries.map((entry) => ({
      entryId: entry.id,
      documentId: null,
      date: entry.date,
      kind: entry.kind,
      document: entry.document,
      content: entry.content,
      amount: entry.amount,
      hasPhoto: Boolean(entry.hasPhoto),
      order: entry.createdAt.getTime(),
    })),
  ];
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  return rows as JournalRow[];
}

export function journalTotals(rows: JournalRow[]) {
  const cents = { income: 0, goods: 0, other: 0, taxes: 0 };
  for (const row of rows) cents[row.kind] += toCents(row.amount);
  const expenses = cents.goods + cents.other + cents.taxes;
  return {
    income: fromCents(cents.income),
    goods: fromCents(cents.goods),
    other: fromCents(cents.other),
    taxes: fromCents(cents.taxes),
    expenses: fromCents(expenses),
  };
}

/** Income of the 12 months ending today, for the VAT threshold. */
export async function incomeLast12Months(proId: string, today: string) {
  const [y, m, d] = today.split("-");
  const from = addDays(`${Number(y) - 1}-${m}-${d}`, 1);
  return journalTotals(await loadJournal(proId, from, today)).income;
}

const csvCell = (value: string) => {
  // A leading =, +, - or @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};
const csvMoney = (amount: number | null) =>
  amount === null ? "" : amount.toFixed(2).replace(".", ",");

/** The eight columns of the VMI journal form, semicolon-separated for Excel. */
export function journalCsv(rows: JournalRow[]) {
  const head = [
    "Eil. Nr.",
    "Data",
    "Dokumento data, pavadinimas ir numeris",
    "Operacijos turinys",
    "Pajamų suma, Eur",
    "Prekių, medžiagų, žaliavų, detalių įsigijimo išlaidos, Eur",
    "Kitos su veikla susijusios išlaidos, Eur",
    "Mokesčiai ir rinkliavos, Eur",
  ];
  const lines = rows.map((row, index) =>
    [
      String(index + 1),
      row.date,
      csvCell(row.document),
      csvCell(row.content),
      csvMoney(row.kind === "income" ? row.amount : null),
      csvMoney(row.kind === "goods" ? row.amount : null),
      csvMoney(row.kind === "other" ? row.amount : null),
      csvMoney(row.kind === "taxes" ? row.amount : null),
    ].join(";"),
  );
  const totals = journalTotals(rows);
  lines.push(
    [
      "",
      "",
      "",
      csvCell("Iš viso"),
      csvMoney(totals.income),
      csvMoney(totals.goods),
      csvMoney(totals.other),
      csvMoney(totals.taxes),
    ].join(";"),
  );
  // The BOM makes Excel read the Lithuanian letters as UTF-8.
  return `﻿${[head.map(csvCell).join(";"), ...lines].join("\r\n")}\r\n`;
}
