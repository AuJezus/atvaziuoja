import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { jobCloseouts, proJobs, proOffers, pros, requests } from "@/db/schema";
import { getCategory, getProblemLabels } from "@/config/catalog";
import { isTestPro } from "@/lib/admin-rules";

/**
 * The price dataset: for every booked job, what the site estimated, what the
 * fixer quoted and what the customer paid in the end. Nothing here is typed
 * in for the purpose; it is read from what the flow already stores.
 */

export type PriceRange = { from: number; to: number };

/**
 * Reads the euros out of a fixer's free-text quote: "80", "80 €",
 * "250-300 €", "nuo 50", "apie 120 eur", "40 €/val." (per hour: no total).
 */
export function quoteRange(
  quote: string | null | undefined,
): PriceRange | null {
  if (!quote) return null;
  const text = quote.toLowerCase().replace(/\s+/g, " ");
  if (/\/\s*(val|h|m2|m²|kv)|per hour|už valand|uz valand/.test(text)) {
    return null;
  }
  const numbers = [...text.matchAll(/\d+(?:[.,]\d{1,2})?/g)]
    .map((match) => Number(match[0].replace(",", ".")))
    .filter((value) => Number.isFinite(value) && value > 0 && value < 100000);
  if (numbers.length === 0 || numbers.length > 2) return null;
  const from = Math.min(...numbers);
  const to = Math.max(...numbers);
  return { from, to };
}

export function median(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const value =
    sorted.length % 2 === 1
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  return Math.round(value * 100) / 100;
}

const HOUR = 3_600_000;

/**
 * A rough guess at how long the job took: from the agreed arrival time to
 * the moment the fixer marked it done. Only trusted when the fixer closed
 * it himself the same day; an invoice written days later says nothing.
 */
export function roughHours(input: {
  visitAt: Date | null;
  closedAt: Date | null;
  via: string | null;
}) {
  if (!input.visitAt || !input.closedAt) return null;
  if (
    input.via !== "link" &&
    input.via !== "dashboard" &&
    input.via !== "sms"
  ) {
    return null;
  }
  const hours = (input.closedAt.getTime() - input.visitAt.getTime()) / HOUR;
  if (hours < 0.25 || hours > 12) return null;
  return Math.round(hours * 4) / 4;
}

export type PriceRow = {
  code: string;
  requestId: string;
  category: string;
  service: string;
  problemIds: string[];
  problems: string[];
  status: string;
  /** What the customer saw on the site before sending the request. */
  estimate: PriceRange | null;
  /** The fixer's quote, as typed and as euros when it reads as a total. */
  quoteText: string | null;
  quote: PriceRange | null;
  /** What the customer paid, once the job is closed as done. */
  finalPrice: number | null;
  /** Estimated hours shown on the site (days are counted as 8 hours). */
  estimatedHours: PriceRange | null;
  /** See roughHours: a guess, not a measurement. */
  roughHours: number | null;
  fixer: string | null;
  closedAt: Date | null;
};

export type PriceGroup = {
  category: string;
  service: string;
  /** Empty for the whole-category line. */
  problemIds: string[];
  job: string;
  jobs: number;
  withFinalPrice: number;
  finalMin: number | null;
  finalMedian: number | null;
  finalMax: number | null;
  quoteMedian: number | null;
  estimateMedian: number | null;
  /** Final price against the estimate shown on the site. */
  belowEstimate: number;
  insideEstimate: number;
  aboveEstimate: number;
  roughHoursMedian: number | null;
};

const middle = (range: PriceRange) => (range.from + range.to) / 2;

function range(from: number | null, to: number | null): PriceRange | null {
  if (from == null && to == null) return null;
  const low = from ?? to!;
  const high = to ?? from!;
  return { from: Math.min(low, high), to: Math.max(low, high) };
}

export function summarise(
  rows: PriceRow[],
  head: Pick<PriceGroup, "category" | "service" | "problemIds" | "job">,
): PriceGroup {
  const finals = rows.flatMap((row) =>
    row.finalPrice != null ? [row.finalPrice] : [],
  );
  let below = 0;
  let inside = 0;
  let above = 0;
  for (const row of rows) {
    if (row.finalPrice == null || !row.estimate) continue;
    if (row.finalPrice < row.estimate.from) below += 1;
    else if (row.finalPrice > row.estimate.to) above += 1;
    else inside += 1;
  }
  return {
    ...head,
    jobs: rows.length,
    withFinalPrice: finals.length,
    finalMin: finals.length ? Math.min(...finals) : null,
    finalMedian: median(finals),
    finalMax: finals.length ? Math.max(...finals) : null,
    quoteMedian: median(
      rows.flatMap((row) => (row.quote ? [middle(row.quote)] : [])),
    ),
    estimateMedian: median(
      rows.flatMap((row) => (row.estimate ? [middle(row.estimate)] : [])),
    ),
    belowEstimate: below,
    insideEstimate: inside,
    aboveEstimate: above,
    roughHoursMedian: median(
      rows.flatMap((row) => (row.roughHours != null ? [row.roughHours] : [])),
    ),
  };
}

/** One line per trade, then one per exact job under it, busiest first. */
export function groupPrices(rows: PriceRow[]): PriceGroup[] {
  const byCategory = new Map<string, PriceRow[]>();
  for (const row of rows) {
    byCategory.set(row.category, [
      ...(byCategory.get(row.category) ?? []),
      row,
    ]);
  }
  const groups: PriceGroup[] = [];
  const categories = [...byCategory.entries()].sort(
    (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );
  for (const [category, inCategory] of categories) {
    const service = inCategory[0].service;
    groups.push(
      summarise(inCategory, {
        category,
        service,
        problemIds: [],
        job: "All jobs",
      }),
    );
    const byJob = new Map<string, PriceRow[]>();
    for (const row of inCategory) {
      const key = [...row.problemIds].sort().join("+");
      byJob.set(key, [...(byJob.get(key) ?? []), row]);
    }
    const jobs = [...byJob.entries()].sort(
      (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
    );
    for (const [, inJob] of jobs) {
      groups.push(
        summarise(inJob, {
          category,
          service,
          problemIds: [...inJob[0].problemIds].sort(),
          job: inJob[0].problems.join(" + ") || "Not specified",
        }),
      );
    }
  }
  return groups;
}

/**
 * Every job that got as far as a fixer's accepted quote or a final price,
 * newest first. Test fixers (TESTAS) are left out.
 */
export async function loadPriceRows(): Promise<PriceRow[]> {
  const [offers, closeouts] = await Promise.all([
    db
      .select({
        requestId: proOffers.requestId,
        proId: proOffers.proId,
        quote: proOffers.quote,
      })
      .from(proOffers)
      .where(eq(proOffers.status, "accepted")),
    db.select().from(jobCloseouts).where(eq(jobCloseouts.outcome, "done")),
  ]);
  const ids = [
    ...new Set([
      ...offers.map((offer) => offer.requestId),
      ...closeouts.map((closeout) => closeout.requestId),
    ]),
  ];
  if (ids.length === 0) return [];

  const [requestRows, jobs, fixers] = await Promise.all([
    db.select().from(requests).where(inArray(requests.id, ids)),
    db
      .select({
        requestId: proJobs.requestId,
        proId: proJobs.proId,
        startsAt: proJobs.startsAt,
      })
      .from(proJobs)
      .where(inArray(proJobs.requestId, ids)),
    db.select({ id: pros.id, name: pros.name }).from(pros),
  ]);
  const fixerName = new Map(fixers.map((fixer) => [fixer.id, fixer.name]));
  const closeoutOf = new Map(closeouts.map((row) => [row.requestId, row]));

  const rows: PriceRow[] = [];
  for (const request of requestRows) {
    const closeout = closeoutOf.get(request.id) ?? null;
    const proId = closeout?.proId ?? request.proId;
    const fixer =
      (proId ? fixerName.get(proId) : null) ?? request.meistrasName ?? null;
    if (fixer && isTestPro({ name: fixer })) continue;
    const offer =
      offers.find((o) => o.requestId === request.id && o.proId === proId) ??
      null;
    // An accepted offer whose customer went with someone else is not a job.
    if (!closeout && (!offer || request.proId !== offer.proId)) continue;
    if (!closeout && request.status === "cancelled") continue;
    const quote = quoteRange(offer?.quote);
    if (!quote && closeout?.finalPrice == null) continue;

    const job = jobs.find(
      (j) => j.requestId === request.id && j.proId === proId,
    );
    const perUnit = request.estimatedDurationUnit === "days" ? 8 : 1;
    const hours = range(
      request.estimatedDurationFrom,
      request.estimatedDurationTo,
    );
    rows.push({
      code: request.publicCode,
      requestId: request.id,
      category: request.category,
      service: getCategory(request.category)?.label ?? request.category,
      problemIds: request.problems,
      problems: getProblemLabels(request.category, request.problems),
      status: request.status,
      estimate: range(
        request.aiPriceFrom ?? request.estimatedPriceFrom,
        request.aiPriceTo ?? request.estimatedPriceTo,
      ),
      quoteText: offer?.quote ?? null,
      quote,
      finalPrice: closeout?.finalPrice ?? null,
      estimatedHours: hours && {
        from: hours.from * perUnit,
        to: hours.to * perUnit,
      },
      roughHours: roughHours({
        visitAt: job?.startsAt ?? null,
        closedAt: closeout?.answeredAt ?? null,
        via: closeout?.via ?? null,
      }),
      fixer,
      closedAt: closeout?.answeredAt ?? null,
    });
  }
  return rows.sort(
    (a, b) =>
      (b.closedAt?.getTime() ?? Infinity) -
        (a.closedAt?.getTime() ?? Infinity) || b.code.localeCompare(a.code),
  );
}

export async function loadPriceData() {
  const rows = await loadPriceRows();
  return {
    rows,
    groups: groupPrices(rows),
    all: summarise(rows, {
      category: "",
      service: "All trades",
      problemIds: [],
      job: "All jobs",
    }),
  };
}
