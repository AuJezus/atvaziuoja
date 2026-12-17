"use client";

import { useMemo, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import type {
  FieldErrors,
  UseFormClearErrors,
  UseFormGetValues,
  UseFormSetValue,
} from "react-hook-form";
import { useTranslations } from "next-intl";
import {
  categories,
  getCategory,
  isCatchAllProblem,
  type CategoryId,
} from "@/config/catalog";
import { aggregateCatalogEstimates, formatDurationBand, formatPriceBand } from "@/lib/estimates";
import { useBandLabels } from "@/lib/use-band-labels";
import type { WizardFormValues } from "@/lib/request-schema";
import { EstimateSummary } from "@/components/wizard/estimate-summary";
import { Button } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Props = {
  category: CategoryId | "";
  problems: string[];
  errors: FieldErrors<WizardFormValues>;
  setValue: UseFormSetValue<WizardFormValues>;
  getValues: UseFormGetValues<WizardFormValues>;
  clearErrors: UseFormClearErrors<WizardFormValues>;
  describeText: string;
  describing: boolean;
  describeError: boolean;
  onDescribeText: (text: string) => void;
  onDescribe: () => void;
};

export function ProblemsStep({
  category,
  problems,
  errors,
  setValue,
  getValues,
  clearErrors,
  describeText,
  describing,
  describeError,
  onDescribeText,
  onDescribe,
}: Props) {
  const t = useTranslations("wizard");
  const tCatalog = useTranslations("catalog");
  const bands = useBandLabels();
  const selectedCategory = category ? getCategory(category) : undefined;
  // Someone who already picked a job on the home page has nothing to describe.
  const [showDescribe] = useState(
    () => !((problems?.length ?? 0) > 0 && category !== "nezinau"),
  );

  const estimate = useMemo(
    () =>
      category
        ? aggregateCatalogEstimates(category, problems ?? [])
        : { hasUnknown: false },
    [category, problems],
  );

  function toggleProblem(id: string) {
    const current = getValues("problems") ?? [];
    const next = isCatchAllProblem(id)
      ? [id]
      : current.includes(id)
        ? current.filter((p) => p !== id && !isCatchAllProblem(p))
        : [...current.filter((p) => !isCatchAllProblem(p)), id];

    setValue("problems", next, { shouldDirty: true });
    if (errors.problems) clearErrors("problems");

    const band = category
      ? aggregateCatalogEstimates(category, next)
      : { hasUnknown: false };
    setValue("estimatedPriceFrom", band.priceFrom ?? null);
    setValue("estimatedPriceTo", band.priceTo ?? null);
    setValue("estimatedDurationFrom", band.durationFrom ?? null);
    setValue("estimatedDurationTo", band.durationTo ?? null);
    setValue("estimatedDurationUnit", band.durationUnit ?? null);
  }

  return (
    <section>
      <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
        {t("problem.title")}
      </h1>
      <p className="mt-2 text-[var(--ink-muted)]">{t("problem.leadMulti")}</p>

      {showDescribe ? (
        <>
          <Field
            data-invalid={describeError || undefined}
            className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-3.5 sm:p-4"
          >
            <label
              htmlFor="describe-job"
              className="flex items-center gap-2 text-sm font-medium text-[var(--ink)]"
            >
              <Sparkles aria-hidden className="size-4 text-[var(--pine)]" />
              {t("problem.describeLabel")}
            </label>
            <Textarea
              id="describe-job"
              rows={2}
              maxLength={600}
              value={describeText}
              aria-invalid={describeError}
              enterKeyHint="go"
              placeholder={t("problem.describePlaceholder")}
              className="mt-2 bg-[var(--surface)] text-base sm:text-sm"
              onChange={(e) => onDescribeText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onDescribe();
                }
              }}
            />
            {describeError ? (
              <FieldError>{t("problem.describeTooShort")}</FieldError>
            ) : null}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="min-w-0 flex-1 basis-48 text-xs leading-relaxed text-[var(--ink-muted)]">
                {t("problem.describeHint")}
              </p>
              <Button
                type="button"
                disabled={describing}
                onClick={onDescribe}
                className="h-10 rounded-lg px-5"
              >
                {describing ? (
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                ) : null}
                {describing
                  ? t("problem.describeBusy")
                  : t("problem.describeCta")}
              </Button>
            </div>
          </Field>
          <p className="mt-6 text-sm font-medium text-[var(--ink)]">
            {t("problem.orPick")}
          </p>
        </>
      ) : null}

      <Field className={showDescribe ? "mt-3" : "mt-6"}>
        <div className="flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setValue("category", item.id, { shouldDirty: true });
                setValue(
                  "problems",
                  item.id === "nezinau" ? ["nezinau"] : [],
                  { shouldDirty: true },
                );
                clearErrors(["category", "problems"]);
              }}
              className={cn(
                "rounded-lg border px-3.5 py-2.5 text-sm font-medium transition",
                category === item.id
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "border-[var(--line)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--pine)]/50",
              )}
            >
              {tCatalog(`categories.${item.id}.label`)}
            </button>
          ))}
        </div>
        <FieldError errors={[errors.category]} />
      </Field>

      {selectedCategory ? (
        <Field
          data-invalid={Boolean(errors.problems) || undefined}
          className="mt-6"
        >
          <p className="mb-3 text-sm font-medium text-[var(--ink)]">
            {t("problem.jobsLabel", {
              category: tCatalog(`categories.${selectedCategory.id}.label`),
            })}
          </p>
          <div className="grid gap-2">
            {selectedCategory.problems.map((problem) => {
              const active = problems?.includes(problem.id);
              const price = formatPriceBand(
                problem.priceFrom,
                problem.priceTo,
                bands,
              );
              const duration = formatDurationBand(
                problem.durationFrom,
                problem.durationTo,
                problem.durationUnit,
                bands,
              );
              return (
                <button
                  key={problem.id}
                  type="button"
                  onClick={() => toggleProblem(problem.id)}
                  className={cn(
                    "flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition",
                    active
                      ? "border-[var(--ink)] bg-[var(--pine-soft)] ring-1 ring-[var(--ink)]"
                      : "border-[var(--line)] bg-[var(--card)] hover:border-[var(--pine)]/40",
                    errors.problems && !active && "border-destructive/50",
                  )}
                >
                  <div>
                    <div className="font-medium text-[var(--ink)]">
                      {tCatalog(
                        `problems.${selectedCategory.id}.${problem.id}`,
                      )}
                    </div>
                    {(price || duration) && (
                      <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-[var(--ink-muted)]">
                        {price ? <span>{price}</span> : null}
                        {duration ? <span>{duration}</span> : null}
                      </div>
                    )}
                  </div>
                  <span
                    className={cn(
                      "mt-0.5 size-5 shrink-0 rounded-full border",
                      active
                        ? "border-[var(--primary)] bg-[var(--primary)]"
                        : "border-[var(--line)] bg-[var(--card)]",
                    )}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
          <FieldError errors={[errors.problems]} />
        </Field>
      ) : null}

      {(problems?.length ?? 0) > 0 ? (
        <EstimateSummary
          className="mt-5"
          estimate={estimate}
          selectedCount={problems.length}
        />
      ) : null}
    </section>
  );
}
