"use client";

import { useTranslations } from "next-intl";
import { getCategory } from "@/config/catalog";
import {
  formatDurationBand,
  formatPriceBand,
  type EstimateBand,
} from "@/lib/estimates";
import { useBandLabels } from "@/lib/use-band-labels";
import type { WizardFormValues } from "@/lib/request-schema";
import { Search } from "lucide-react";

type Props = {
  values: WizardFormValues;
  estimate: EstimateBand;
};

export function ConfirmStep({ values, estimate }: Props) {
  const t = useTranslations("wizard.confirm");
  const tCatalog = useTranslations("catalog");
  const category = getCategory(values.category);
  const bands = useBandLabels();

  const price =
    formatPriceBand(
      values.aiPriceFrom ?? estimate.priceFrom ?? values.estimatedPriceFrom ?? undefined,
      values.aiPriceTo ?? estimate.priceTo ?? values.estimatedPriceTo ?? undefined,
      bands,
    ) ?? null;
  const duration =
    formatDurationBand(
      values.aiDurationFrom ??
        estimate.durationFrom ??
        values.estimatedDurationFrom ??
        undefined,
      values.aiDurationTo ??
        estimate.durationTo ??
        values.estimatedDurationTo ??
        undefined,
      values.aiDurationUnit ??
        estimate.durationUnit ??
        values.estimatedDurationUnit ??
        undefined,
      bands,
    ) ?? null;

  return (
    <section>
      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-[var(--pine-soft)] text-[var(--pine)]">
        <Search className="size-6" strokeWidth={2} />
      </div>
      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
        {t("title")}
      </h1>
      <p className="mt-2 text-[var(--ink-muted)]">{t("lead")}</p>

      <div className="mt-6 space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4">
        {category ? (
          <div>
            <p className="text-xs uppercase tracking-wide text-[var(--ink-muted)]">
              {t("categoryLabel")}
            </p>
            <p className="mt-0.5 font-medium text-[var(--ink)]">
              {tCatalog(`categories.${category.id}.label`)}
            </p>
          </div>
        ) : null}
        <div>
          <p className="text-xs uppercase tracking-wide text-[var(--ink-muted)]">
            {t("jobsLabel")}
          </p>
          <ul className="mt-1 list-inside list-disc text-sm text-[var(--ink)]">
            {values.problems.map((id) => (
              <li key={id}>
                {category
                  ? tCatalog(`problems.${values.category}.${id}`)
                  : id}
              </li>
            ))}
          </ul>
        </div>
        {(price || duration) && (
          <div>
            <p className="text-xs uppercase tracking-wide text-[var(--ink-muted)]">
              {t("estimateLabel")}
            </p>
            <p className="mt-0.5 text-sm text-[var(--ink)]">
              {[price, duration].filter(Boolean).join(" · ")}
            </p>
          </div>
        )}
        {values.address ? (
          <div>
            <p className="text-xs uppercase tracking-wide text-[var(--ink-muted)]">
              {t("addressLabel")}
            </p>
            <p className="mt-0.5 text-sm text-[var(--ink)]">{values.address}</p>
          </div>
        ) : null}
      </div>

      <p className="mt-5 rounded-2xl border border-[var(--pine)]/20 bg-[var(--pine-soft)]/60 px-4 py-3 text-sm leading-relaxed text-[var(--ink)]">
        {t("disclaimer")}
      </p>
    </section>
  );
}
