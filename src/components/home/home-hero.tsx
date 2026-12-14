import { Check, MapPin, Truck } from "lucide-react";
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
import { HeroMap } from "@/components/home/hero-map";
import {
  ProblemPicker,
  type PickerGroup,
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
  const toJob = (categoryId: string, problemId: string): PickerJob[] => {
    const problem = categories
      .find((category) => category.id === categoryId)
      ?.problems.find((item) => item.id === problemId);
    const price = problem
      ? formatPriceBand(problem.priceFrom, problem.priceTo, bands)
      : null;
    if (!problem || !price) return [];
    return [
      {
        categoryId: categoryId as CategoryId,
        problemId,
        label: tCatalog(`problems.${categoryId}.${problemId}`),
        price,
        duration: formatDurationBand(
          problem.durationFrom,
          problem.durationTo,
          problem.durationUnit,
          bands,
        ),
      },
    ];
  };

  const jobs = popularJobs.flatMap((job) =>
    toJob(job.categoryId, job.problemId),
  );
  const groups: PickerGroup[] = [
    { id: "popular", label: t("popular"), jobs },
    ...categories.map((category) => ({
      id: category.id,
      label: tCatalog(`categories.${category.id}.label`),
      jobs: category.problems.flatMap((problem) =>
        toJob(category.id, problem.id),
      ),
    })),
  ].filter((group) => group.jobs.length > 0);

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
      <section className="site-dark relative isolate overflow-hidden bg-[var(--night)] text-white">
        <div className="absolute inset-0 -z-10 hidden sm:block">
          <HeroMap />
        </div>
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 pb-12 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-14 lg:px-10 lg:pb-16 lg:pt-10">
          <div className="min-w-0">
            <p className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[var(--hivis)] sm:text-sm">
              <MapPin aria-hidden className="size-4" strokeWidth={2.6} />
              {t("badge")}
            </p>
            <h1 className="rise-in mt-5 font-heading text-[2.9rem] font-extrabold leading-[0.95] tracking-[-0.03em] sm:text-7xl lg:text-[5.4rem]">
              {t("titleLine1")}{" "}
              <span className="text-[var(--hivis)]">{t("titleLine2")}</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-[var(--night-muted)] sm:text-xl">
              {t("pickLead")}
            </p>
            <ul className="mt-7 hidden flex-wrap gap-x-6 gap-y-2 text-sm font-bold text-white lg:flex">
              {[t("proofFreeLine"), t("reassuranceConfirm")].map(
                (line) => (
                  <li key={line} className="flex items-center gap-2">
                    <Check
                      aria-hidden
                      className="size-4 text-[var(--hivis)]"
                      strokeWidth={3}
                    />
                    {line}
                  </li>
                ),
              )}
            </ul>
          </div>

          {/* "On the way": a road running in from the left edge to the ticket. */}
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-[5.75rem] right-[calc(27rem+2.5rem)] hidden w-screen lg:block"
          >
            <svg className="block h-1 w-full" preserveAspectRatio="none">
              <line
                className="animate-dash"
                x1="0"
                x2="100%"
                y1="2"
                y2="2"
                stroke="var(--hivis)"
                strokeWidth="3"
                strokeDasharray="14 18"
                strokeLinecap="round"
              />
            </svg>
            <span className="animate-van absolute -top-5 right-3 grid size-11 place-items-center rounded-full bg-[var(--hivis)] text-[var(--night)] shadow-[0_0_0_6px_var(--night)]">
              <Truck className="size-5" strokeWidth={2.4} />
            </span>
          </div>

          <ProblemPicker
            jobs={jobs}
            groups={groups}
            labels={{
              title: t("pickTitle"),
              hours: `${pad(WORK_HOUR_START)}–${pad(WORK_HOUR_END)}`,
              pick: t("pickLabel"),
              priceNote: t("priceNote"),
              duration: t("durationLabel"),
              cta: t("pickCta"),
              microcopy: t("formMicrocopy"),
              other: t("otherProblem"),
              change: t("pickChange"),
              sheetHint: t("priceNote"),
            }}
          />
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
