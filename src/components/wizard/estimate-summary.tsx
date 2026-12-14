"use client";

import { useTranslations } from "next-intl";
import {
  formatDurationBand,
  formatPriceBand,
  type EstimateBand,
} from "@/lib/estimates";
import { useBandLabels } from "@/lib/use-band-labels";
import { cn } from "@/lib/utils";

type Props = {
  estimate: EstimateBand;
  selectedCount?: number;
  className?: string;
  compact?: boolean;
};

export function EstimateSummary({
  estimate,
  selectedCount,
  className,
  compact,
}: Props) {
  const t = useTranslations("wizard.estimates");
  const bands = useBandLabels();
  const price = formatPriceBand(estimate.priceFrom, estimate.priceTo, bands);
  const duration = formatDurationBand(
    estimate.durationFrom,
    estimate.durationTo,
    estimate.durationUnit,
    bands,
  );

  if (!price && !duration && !estimate.hasUnknown) return null;

  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--line)] bg-[var(--card)] px-4 py-3",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-[var(--ink)]">
        {selectedCount != null && selectedCount > 0 ? (
          <span className="font-medium">
            {t("selected", { count: selectedCount })}
          </span>
        ) : null}
        {price ? <span>{price}</span> : null}
        {duration ? (
          <span className="text-[var(--ink-muted)]">{duration}</span>
        ) : null}
        {!price && estimate.hasUnknown ? (
          <span className="text-[var(--ink-muted)]">{t("afterDescription")}</span>
        ) : null}
      </div>
      {!compact ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)]">
          {t("disclaimer")}
        </p>
      ) : null}
    </div>
  );
}
