import { getLocale, getTranslations } from "next-intl/server";
import {
  categories,
  WORK_HOUR_END,
  WORK_HOUR_START,
  type CategoryId,
} from "@/config/catalog";
import { popularJobs } from "@/config/popular-jobs";
import { getBandLabels } from "@/lib/band-labels";
import { formatDurationBand, formatPriceBand } from "@/lib/estimates";
import {
  ProblemPicker,
  type PickerJob,
} from "@/components/home/problem-picker";

const pad = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/** Lowest labour price in the catalog — the honest "from" figure. */
export function lowestCatalogPrice() {
  return Math.min(
    ...categories.flatMap((category) =>
      category.problems.flatMap((problem) =>
        problem.priceFrom == null ? [] : [problem.priceFrom],
      ),
    ),
  );
}

export async function HomeHero() {
  const locale = await getLocale();
  const [t, tCatalog, bands] = await Promise.all([
    getTranslations({ locale, namespace: "home.hero" }),
    getTranslations({ locale, namespace: "catalog" }),
    getBandLabels(locale),
  ]);

  // Prices and durations are formatted on the server so the picker ships no
  // catalog or Intl code to the browser.
  const jobs: PickerJob[] = popularJobs.flatMap((job) => {
    const problem = categories
      .find((category) => category.id === job.categoryId)
      ?.problems.find((item) => item.id === job.problemId);
    const price = problem
      ? formatPriceBand(problem.priceFrom, problem.priceTo, bands)
      : null;
    if (!problem || !price) return [];
    return [
      {
        categoryId: job.categoryId as CategoryId,
        problemId: job.problemId,
        label: tCatalog(`problems.${job.categoryId}.${job.problemId}`),
        price,
        duration: formatDurationBand(
          problem.durationFrom,
          problem.durationTo,
          problem.durationUnit,
          bands,
        ),
      },
    ];
  });

  const proof = [
    {
      value: formatPriceBand(lowestCatalogPrice(), undefined, bands) ?? "",
      label: t("proofPriceLabel"),
    },
    { value: t("proofFree"), label: t("proofFreeLabel") },
    {
      value: `${String(WORK_HOUR_START).padStart(2, "0")}–${WORK_HOUR_END}`,
      label: t("proofHoursLabel"),
    },
    { value: t("proofConfirm"), label: t("proofConfirmLabel") },
  ];

  return (
    <>
      <section className="bg-[var(--night)] text-white">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-12">
          <ProblemPicker
            jobs={jobs}
            labels={{
              pick: t("pickLabel"),
              priceNote: t("priceNote"),
              duration: t("durationLabel"),
              cta: t("pickCta"),
              microcopy: t("formMicrocopy"),
              other: t("otherProblem"),
            }}
          >
            <p className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--hivis)] sm:text-sm">
              <span
                aria-hidden
                className="animate-pulse-soft size-2.5 rounded-full bg-[var(--hivis)]"
              />
              {t("live", {
                from: pad(WORK_HOUR_START),
                to: pad(WORK_HOUR_END),
              })}
            </p>
            <h1 className="rise-in mt-5 font-heading text-[2.9rem] font-extrabold leading-[0.95] tracking-[-0.03em] sm:text-7xl lg:text-[5.4rem]">
              {t("titleLine1")}{" "}
              <span className="text-[var(--hivis)]">{t("titleLine2")}</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-[var(--night-muted)] sm:text-xl">
              {t("pickLead")}
            </p>
          </ProblemPicker>
        </div>
      </section>

      <section className="bg-[var(--hivis)] text-[var(--night)]">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-5 px-4 py-7 sm:px-6 lg:grid-cols-4 lg:px-10">
          {proof.map((item) => (
            <div key={item.label} className="flex flex-col-reverse">
              <dt className="text-sm font-bold leading-snug">{item.label}</dt>
              <dd className="font-heading text-3xl font-extrabold tracking-tight sm:text-4xl">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
