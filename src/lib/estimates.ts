import {
  getCategory,
  getProblem,
  type DurationUnit,
} from "@/config/catalog";

export type EstimateBand = {
  priceFrom?: number;
  priceTo?: number;
  durationFrom?: number;
  durationTo?: number;
  durationUnit?: DurationUnit;
  hasUnknown: boolean;
};

function toHours(value: number, unit: DurationUnit): number {
  return unit === "days" ? value * 8 : value;
}

function fromHours(hours: number): { value: number; unit: DurationUnit } {
  if (hours >= 8) {
    return { value: Math.round((hours / 8) * 10) / 10, unit: "days" };
  }
  return { value: Math.round(hours * 10) / 10, unit: "hours" };
}

/** Aggregate catalog estimates for selected problems in a category. */
export function aggregateCatalogEstimates(
  categoryId: string,
  problemIds: string[],
): EstimateBand {
  let priceFrom = 0;
  let priceTo = 0;
  let hoursFrom = 0;
  let hoursTo = 0;
  let priced = 0;
  let hasUnknown = false;

  for (const id of problemIds) {
    const problem = getProblem(categoryId, id);
    if (!problem) continue;
    if (
      problem.priceFrom == null ||
      problem.durationFrom == null ||
      !problem.durationUnit
    ) {
      hasUnknown = true;
      continue;
    }
    priced += 1;
    priceFrom += problem.priceFrom;
    priceTo += problem.priceTo ?? problem.priceFrom;
    hoursFrom += toHours(problem.durationFrom, problem.durationUnit);
    hoursTo += toHours(
      problem.durationTo ?? problem.durationFrom,
      problem.durationUnit,
    );
  }

  if (priced === 0) {
    return { hasUnknown: hasUnknown || problemIds.length > 0 };
  }

  const from = fromHours(hoursFrom);
  const to = fromHours(hoursTo);
  const durationUnit: DurationUnit =
    from.unit === "days" || to.unit === "days" ? "days" : "hours";

  const normalizedFrom =
    durationUnit === "days" ? hoursFrom / 8 : hoursFrom;
  const normalizedTo = durationUnit === "days" ? hoursTo / 8 : hoursTo;

  return {
    priceFrom,
    priceTo,
    durationFrom: Math.round(normalizedFrom * 10) / 10,
    durationTo: Math.round(normalizedTo * 10) / 10,
    durationUnit,
    hasUnknown,
  };
}

export type BandLabels = {
  locale: string;
  from: string;
  hoursShort: string;
  daysShort: string;
};

const INTL_LOCALES: Record<string, string> = {
  lt: "lt-LT",
  en: "en-GB",
  ru: "ru-RU",
};

export function intlLocale(locale: string): string {
  return INTL_LOCALES[locale] ?? INTL_LOCALES.lt;
}

export function formatPriceBand(
  from: number | undefined,
  to: number | undefined,
  labels: BandLabels,
): string | null {
  if (from == null) return null;
  const fmt = (n: number) =>
    new Intl.NumberFormat(labels.locale, {
      style: "currency",
      currency: "EUR",
      maximumFractionDigits: 0,
    }).format(n);
  if (to == null || to === from) return `${labels.from} ${fmt(from)}`;
  return `${fmt(from)}–${fmt(to)}`;
}

export function formatDurationBand(
  from: number | undefined,
  to: number | undefined,
  unit: DurationUnit | undefined,
  labels: BandLabels,
): string | null {
  if (from == null || !unit) return null;
  const suffix = unit === "days" ? labels.daysShort : labels.hoursShort;
  const fmt = (n: number) =>
    Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
  if (to == null || to === from) return `~${fmt(from)} ${suffix}`;
  return `~${fmt(from)}–${fmt(to)} ${suffix}`;
}

export function categoryHasEstimates(categoryId: string): boolean {
  const category = getCategory(categoryId);
  return Boolean(
    category?.problems.some((p) => p.priceFrom != null),
  );
}

/**
 * Combine an AI quote with the catalog sum for every selected job.
 * AI wins when it looks like a full multi-job total; otherwise the catalog
 * band is used as a floor so one-job quotes cannot hide the other selections.
 */
export function mergeEstimateWithCatalog(
  ai: {
    priceFrom?: number | null;
    priceTo?: number | null;
    durationFrom?: number | null;
    durationTo?: number | null;
    durationUnit?: DurationUnit | null;
  },
  catalog: EstimateBand,
): EstimateBand {
  const aiPriceFrom = ai.priceFrom ?? undefined;
  const aiPriceTo = ai.priceTo ?? aiPriceFrom;
  const catalogFrom = catalog.priceFrom;
  const catalogTo = catalog.priceTo ?? catalogFrom;

  if (aiPriceFrom == null) {
    return catalog;
  }
  if (catalogFrom == null) {
    return {
      priceFrom: aiPriceFrom,
      priceTo: aiPriceTo,
      durationFrom: ai.durationFrom ?? undefined,
      durationTo: ai.durationTo ?? ai.durationFrom ?? undefined,
      durationUnit: ai.durationUnit ?? undefined,
      hasUnknown: false,
    };
  }

  // If AI is clearly below the catalog floor for all selected jobs, lift it.
  const underCounted = aiPriceTo != null && aiPriceTo < catalogFrom * 0.85;
  const priceFrom = underCounted
    ? catalogFrom
    : Math.max(aiPriceFrom, Math.round(catalogFrom * 0.5));
  const priceTo = underCounted
    ? (catalogTo ?? catalogFrom)
    : Math.max(aiPriceTo ?? aiPriceFrom, priceFrom);

  let durationFrom = ai.durationFrom ?? catalog.durationFrom;
  let durationTo = ai.durationTo ?? ai.durationFrom ?? catalog.durationTo;
  let durationUnit = ai.durationUnit ?? catalog.durationUnit;

  if (
    underCounted &&
    catalog.durationFrom != null &&
    catalog.durationUnit
  ) {
    durationFrom = catalog.durationFrom;
    durationTo = catalog.durationTo ?? catalog.durationFrom;
    durationUnit = catalog.durationUnit;
  }

  return {
    priceFrom,
    priceTo,
    durationFrom,
    durationTo,
    durationUnit,
    hasUnknown: catalog.hasUnknown,
  };
}
