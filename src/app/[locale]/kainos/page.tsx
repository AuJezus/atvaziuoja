import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { publicProblems } from "@/config/catalog";
import { publicCategoryIds } from "@/config/category-slugs";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { JsonLd } from "@/components/seo/json-ld";
import { getBandLabels } from "@/lib/band-labels";
import { formatDurationBand, formatPriceBand } from "@/lib/estimates";
import { categoryHref, problemHref } from "@/lib/service-hrefs";
import {
  absoluteUrl,
  breadcrumbList,
  createPageMetadata,
  localePath,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

const HOW_KEYS = [1, 2, 3, 4] as const;
const FAQ_KEYS = [1, 2, 3, 4] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pricesPage" });

  return {
    ...createPageMetadata({
      locale,
      title: t("metaTitle"),
      description: t("metaDescription"),
      path: "/kainos",
    }),
    // The full phrase matters more in search results than the brand suffix.
    title: { absolute: t("metaTitle") },
  };
}

export default async function KainosPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "pricesPage" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });
  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });
  const bands = await getBandLabels(locale);

  const pageUrl = absoluteUrl(localePath(locale, "/kainos"));
  const faq = FAQ_KEYS.map((n) => ({
    question: t(`q${n}`),
    answer: t(`a${n}`),
  }));

  const sections = publicCategoryIds.map((categoryId) => ({
    categoryId,
    name: tNames(categoryId),
    jobs: publicProblems(categoryId)
      .filter((problem) => problem.priceFrom != null)
      .map((problem) => ({
        id: problem.id,
        label: tCatalog(`problems.${categoryId}.${problem.id}`),
        price: formatPriceBand(problem.priceFrom, problem.priceTo, bands),
        duration: formatDurationBand(
          problem.durationFrom,
          problem.durationTo,
          problem.durationUnit,
          bands,
        ),
      })),
  }));

  const structuredData = [
    breadcrumbList([
      {
        name: tHub("breadcrumbHome"),
        url: absoluteUrl(localePath(locale, "/")),
      },
      { name: t("title"), url: pageUrl },
    ]),
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
        <PageEnter>
          <div className="site-dark page-band -mt-10 mb-10 pb-10 pt-8 sm:-mt-16 sm:pb-12 sm:pt-12">
            <h1 className="font-heading text-4xl font-extrabold leading-none tracking-[-0.02em] sm:text-6xl">
              {t("title")}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)]">
              {t("lead")}
            </p>
          </div>

          <p className="max-w-3xl leading-relaxed text-[var(--ink-muted)]">
            {t("note")}
          </p>

          <nav aria-label={t("jumpLabel")} className="mt-6">
            <ul className="flex flex-wrap gap-3">
              {sections.map((section) => (
                <li key={section.categoryId}>
                  <a
                    href={`#${section.categoryId}`}
                    className="inline-block rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--ink)] transition hover:border-[var(--pine)]/40 hover:text-[var(--pine)]"
                  >
                    {section.name}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {sections.map((section) => (
            <section
              key={section.categoryId}
              id={section.categoryId}
              className="mt-12 scroll-mt-24"
            >
              <h2 className="font-heading text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
                <Link
                  href={categoryHref(section.categoryId, locale)}
                  className="hover:text-[var(--pine)]"
                >
                  {t("categoryHeading", { category: section.name })}
                </Link>
              </h2>
              <table className="mt-4 w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--line)] text-sm text-[var(--ink-muted)]">
                    <th scope="col" className="py-2 pr-4 font-medium">
                      {t("colJob")}
                    </th>
                    <th
                      scope="col"
                      className="whitespace-nowrap py-2 pr-4 font-medium"
                    >
                      {t("colPrice")}
                    </th>
                    <th
                      scope="col"
                      className="hidden whitespace-nowrap py-2 font-medium sm:table-cell"
                    >
                      {t("colDuration")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {section.jobs.map((job) => (
                    <tr key={job.id} className="border-b border-[var(--line)]">
                      <th scope="row" className="py-3 pr-4 font-normal">
                        <Link
                          href={problemHref(section.categoryId, job.id, locale)}
                          className="text-[var(--ink)] underline decoration-[var(--line)] underline-offset-4 hover:text-[var(--pine)]"
                        >
                          {job.label}
                        </Link>
                      </th>
                      <td className="whitespace-nowrap py-3 pr-4 font-bold text-[var(--ink)]">
                        {job.price}
                      </td>
                      <td className="hidden whitespace-nowrap py-3 text-[var(--ink-muted)] sm:table-cell">
                        {job.duration}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}

          <section className="mt-16">
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
              {t("howTitle")}
            </h2>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              {HOW_KEYS.map((n) => (
                <div
                  key={n}
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
                >
                  <dt className="text-lg font-bold text-[var(--ink)]">
                    {t(`how${n}Title`)}
                  </dt>
                  <dd className="mt-2 leading-relaxed text-[var(--ink-muted)]">
                    {t(`how${n}Text`)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <Link
            href="/uzklausa"
            className="mt-10 inline-flex min-h-14 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-8 text-lg font-bold text-[var(--primary-foreground)] transition hover:opacity-90 max-sm:w-full"
          >
            {t("cta")}
          </Link>

          <section className="mt-16">
            <h2 className="font-heading text-3xl font-extrabold tracking-tight text-[var(--ink)] sm:text-4xl">
              {t("faqTitle")}
            </h2>
            <div className="mt-4 divide-y divide-[var(--line)]">
              {faq.map((item) => (
                <details key={item.question} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium text-[var(--ink)] [&::-webkit-details-marker]:hidden">
                    {item.question}
                    <span
                      aria-hidden
                      className="text-xl text-[var(--pine)] transition group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-5 leading-relaxed text-[var(--ink-muted)]">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
