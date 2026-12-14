import type { Metadata } from "next";
import { ArrowDown, BadgePercent, ClipboardList, Wallet } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { categories } from "@/config/catalog";
import { getBandLabels } from "@/lib/band-labels";
import { formatPriceBand } from "@/lib/estimates";
import { JsonLd } from "@/components/seo/json-ld";
import { ProSignupForm } from "@/components/pros/pro-signup-form";
import {
  absoluteUrl,
  breadcrumbList,
  createPageMetadata,
  localePath,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

const FORM_ID = "registracija";

const benefits = [
  { key: "b1", Icon: Wallet },
  { key: "b2", Icon: ClipboardList },
  { key: "b3", Icon: BadgePercent },
] as const;
const steps = ["s1", "s2", "s3"] as const;
const faqs = [1, 2, 3, 4] as const;

/** One plausible day of small jobs, priced from the public catalog bands. */
const EXAMPLE_DAY = [
  ["santechnikas", "teka-ciaupas"],
  ["meistras", "spynu-keitimas"],
  ["elektrikas", "sviestuvas"],
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.meistrams" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/meistrams",
  });
}

export default async function MeistramsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pros" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });

  const tCatalog = await getTranslations({ locale, namespace: "catalog" });
  const bands = await getBandLabels(locale);

  const examplePicks = EXAMPLE_DAY.flatMap(([categoryId, problemId]) => {
    const problem = categories
      .find((category) => category.id === categoryId)
      ?.problems.find((item) => item.id === problemId);
    if (problem?.priceFrom == null || problem.priceTo == null) return [];
    return [{ categoryId, problemId, from: problem.priceFrom, to: problem.priceTo }];
  });
  const exampleJobs = examplePicks.map((pick) => ({
    label: tCatalog(`problems.${pick.categoryId}.${pick.problemId}`),
    price: formatPriceBand(pick.from, pick.to, bands) ?? "",
  }));
  const exampleTotal =
    formatPriceBand(
      examplePicks.reduce((sum, pick) => sum + pick.from, 0),
      examplePicks.reduce((sum, pick) => sum + pick.to, 0),
      bands,
    ) ?? "";
  const zero = new Intl.NumberFormat(bands.locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(0);

  const pageUrl = absoluteUrl(localePath(locale, "/meistrams"));

  const structuredData = [
    breadcrumbList([
      {
        name: tHub("breadcrumbHome"),
        url: absoluteUrl(localePath(locale, "/")),
      },
      { name: t("kicker"), url: pageUrl },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((n) => ({
        "@type": "Question",
        name: t(`faq.q${n}`),
        acceptedAnswer: { "@type": "Answer", text: t(`faq.a${n}`) },
      })),
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="flex-1">
        <PageEnter>
          <section className="site-dark bg-[var(--night)] text-white">
            <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:gap-14 lg:px-10 lg:pb-16 lg:pt-14">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--hivis)] sm:text-sm">
                  {t("kicker")}
                </p>
                <h1 className="mt-4 text-balance font-heading text-[2.1rem] font-extrabold leading-[1.02] tracking-[-0.02em] sm:text-5xl lg:text-6xl">
                  {t("title")}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--night-muted)] sm:text-lg">
                  {t("lead")}
                </p>
                <a
                  href={`#${FORM_ID}`}
                  className="mt-6 inline-flex min-h-13 items-center justify-center gap-2 rounded-lg bg-[var(--hivis)] px-7 text-base font-bold text-[var(--night)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white max-sm:w-full"
                >
                  {t("heroCta")}
                  <ArrowDown className="size-4" aria-hidden />
                </a>
                <p className="mt-3 text-sm text-[var(--night-muted)]">
                  {t("heroNote")}
                </p>
              </div>

              <div className="overflow-hidden rounded-2xl bg-[var(--paper)] text-[var(--night)] shadow-[0_50px_90px_-40px_rgba(0,0,0,0.9)]">
                <h2 className="px-5 pt-5 font-heading text-xl font-extrabold tracking-tight sm:px-6 sm:pt-6">
                  {t("example.title")}
                </h2>
                <ul className="mt-3 divide-y divide-[var(--night)]/10 px-5 sm:px-6">
                  {exampleJobs.map((job) => (
                    <li
                      key={job.label}
                      className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
                    >
                      <span className="font-bold">{job.label}</span>
                      <span className="shrink-0 tabular-nums text-[var(--night)]/75">
                        {job.price}
                      </span>
                    </li>
                  ))}
                  <li className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                    <span className="font-bold">{t("example.commission")}</span>
                    <span className="shrink-0 font-bold tabular-nums text-[var(--pine)]">
                      {zero}
                    </span>
                  </li>
                </ul>
                <div className="mt-2 bg-[var(--night-raised)] px-5 pb-5 pt-4 text-white sm:px-6">
                  <p className="text-sm font-bold text-[var(--night-muted)]">
                    {t("example.keep")}
                  </p>
                  <p className="mt-1 font-heading text-4xl font-extrabold leading-none tracking-tight text-[var(--hivis)] sm:text-[2.6rem]">
                    {exampleTotal}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-[var(--night-muted)]">
                    {t("example.note")}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section
            id={FORM_ID}
            aria-labelledby="pros-form"
            className="scroll-mt-6 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-10 sm:px-6 sm:py-14"
          >
            <div className="mx-auto max-w-2xl">
              <h2
                id="pros-form"
                className="font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)]"
              >
                {t("form.title")}
              </h2>
              <p className="mb-6 mt-2 text-[var(--ink-muted)]">
                {t("form.lead")}
              </p>
              <ProSignupForm />
            </div>
          </section>

          <section
            aria-labelledby="pros-benefits"
            className="px-4 py-14 sm:px-6"
          >
            <div className="mx-auto max-w-5xl">
              <h2
                id="pros-benefits"
                className="text-center font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)]"
              >
                {t("benefits.title")}
              </h2>
              <ul className="mt-8 grid gap-4 md:grid-cols-3">
                {benefits.map(({ key, Icon }) => (
                  <li
                    key={key}
                    className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-6"
                  >
                    <span className="grid size-11 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)]">
                      <Icon className="size-5" strokeWidth={1.9} />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold text-[var(--ink)]">
                      {t(`benefits.${key}Title`)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {t(`benefits.${key}Text`)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section
            aria-labelledby="pros-steps"
            className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-14 sm:px-6"
          >
            <div className="mx-auto max-w-5xl">
            <h2
              id="pros-steps"
              className="text-center font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)]"
            >
              {t("steps.title")}
            </h2>
            <ol className="mt-8 grid gap-6 md:grid-cols-3">
              {steps.map((key, index) => (
                <li key={key} className="flex gap-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--primary)] font-heading text-sm font-extrabold text-[var(--primary-foreground)]">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold text-[var(--ink)]">
                      {t(`steps.${key}Title`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {t(`steps.${key}Text`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            </div>
          </section>

          <section
            aria-labelledby="pros-faq"
            className="mx-auto w-full max-w-2xl px-4 py-14 sm:px-6"
          >
            <h2
              id="pros-faq"
              className="font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)]"
            >
              {t("faq.title")}
            </h2>
            <dl className="mt-6 space-y-6">
              {faqs.map((n) => (
                <div key={n}>
                  <dt className="font-semibold text-[var(--ink)]">
                    {t(`faq.q${n}`)}
                  </dt>
                  <dd className="mt-1 leading-relaxed text-[var(--ink-muted)]">
                    {t(`faq.a${n}`)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
