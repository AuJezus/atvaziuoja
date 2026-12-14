import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { categories, getCategory, publicProblems } from "@/config/catalog";
import {
  categoryFromSlug,
  categorySlug,
  publicCategoryIds,
} from "@/config/category-slugs";
import { SiteFooter } from "@/components/layout/site-footer";
import { StickyCta } from "@/components/layout/sticky-cta";
import { SiteHeader } from "@/components/layout/site-header";
import { PageEnter } from "@/components/layout/page-enter";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { getBandLabels } from "@/lib/band-labels";
import { formatDurationBand, formatPriceBand } from "@/lib/estimates";
import { categoryHref, problemHref } from "@/lib/service-hrefs";
import { absoluteUrl, createPageMetadata, localePath } from "@/lib/seo";

const FAQ_KEYS = ["1", "2", "3", "4"] as const;

/** Siblings shown under "other services", wrapping the catalog order. */
function relatedCategories(currentId: string) {
  const list = categories.filter(
    (category) => category.id !== "nezinau" && category.id !== currentId,
  );
  const start = categories.findIndex((category) => category.id === currentId);
  return [0, 1, 2].map((offset) => list[(start + offset) % list.length]);
}

type Props = {
  params: Promise<{ locale: Locale; category: string }>;
};

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    publicCategoryIds.map((id) => ({
      locale,
      category: categorySlug(id, locale),
    })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const categoryId = categoryFromSlug(slug, locale);
  const category = categoryId ? getCategory(categoryId) : null;
  const tMeta = await getTranslations({ locale, namespace: "meta.service" });

  if (!category || category.id === "nezinau") {
    return createPageMetadata({
      locale,
      title: tMeta("notFoundTitle"),
      description: tMeta("notFoundDescription"),
      path: { pathname: "/paslaugos/[category]", params: { category: slug } },
      noIndex: true,
    });
  }

  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });
  const title = tNames(category.id);
  const details = tCatalog(`categories.${category.id}.description`);
  // "Santechnikas Vilniuje – kainos nuo 20 €": price in the search result.
  const prices = publicProblems(category.id)
    .map((problem) => problem.priceFrom)
    .filter((price): price is number => price != null);
  const metaTitle =
    prices.length > 0
      ? tMeta("title", { title, price: Math.min(...prices) })
      : title;

  return createPageMetadata({
    locale,
    title: metaTitle,
    description: tMeta("description", {
      title,
      details: details.toLowerCase(),
    }),
    path: (alternate) => categoryHref(category.id, alternate),
  });
}

export default async function ServicePage({ params }: Props) {
  const { locale, category: slug } = await params;
  const categoryId = categoryFromSlug(slug, locale);
  const category = categoryId ? getCategory(categoryId) : null;

  if (!category || category.id === "nezinau") notFound();

  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "servicePage" });
  const tHeader = await getTranslations({ locale, namespace: "header" });
  const tHero = await getTranslations({ locale, namespace: "home.hero" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });
  const tMeta = await getTranslations({ locale, namespace: "meta.service" });
  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });
  const tPage = await getTranslations({
    locale,
    namespace: `servicePages.${category.id}`,
  });
  const bands = await getBandLabels(locale);

  const title = tNames(category.id);
  const details = tCatalog(`categories.${category.id}.description`);
  const pageUrl = absoluteUrl(localePath(locale, categoryHref(category.id, locale)));
  const hubUrl = absoluteUrl(localePath(locale, "/paslaugos"));
  const description = tMeta("description", {
    title,
    details: details.toLowerCase(),
  });

  const problems = category.problems
    .filter((problem) => problem.id !== "nezinau" && problem.id !== "kiti")
    .map((problem) => ({
      id: problem.id,
      label: tCatalog(`problems.${category.id}.${problem.id}`),
      priceFrom: problem.priceFrom,
      priceTo: problem.priceTo,
      price: formatPriceBand(problem.priceFrom, problem.priceTo, bands),
      duration: formatDurationBand(
        problem.durationFrom,
        problem.durationTo,
        problem.durationUnit,
        bands,
      ),
    }));

  /** Only priced jobs belong in the table — the rest have nothing to show. */
  const pricedProblems = problems.filter((problem) => problem.price);
  const related = relatedCategories(category.id);
  const faq = FAQ_KEYS.map((n) => ({
    question: tPage(`faq.q${n}`),
    answer: tPage(`faq.a${n}`),
  }));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: title,
      description,
      url: pageUrl,
      areaServed: {
        "@type": "City",
        name: "Vilnius",
      },
      provider: {
        "@type": "Organization",
        "@id": absoluteUrl("/#organization"),
        name: "Atvažiuoja.lt",
        url: absoluteUrl("/"),
      },
      serviceType: problems.map((problem) => problem.label),
      ...(pricedProblems.length
        ? {
            hasOfferCatalog: {
              "@type": "OfferCatalog",
              name: t("pricesTitle"),
              itemListElement: pricedProblems.map((problem) => ({
                "@type": "Offer",
                priceCurrency: "EUR",
                itemOffered: {
                  "@type": "Service",
                  name: problem.label,
                  areaServed: { "@type": "City", name: "Vilnius" },
                },
                priceSpecification: {
                  "@type": "PriceSpecification",
                  priceCurrency: "EUR",
                  minPrice: problem.priceFrom,
                  maxPrice: problem.priceTo ?? problem.priceFrom,
                },
              })),
            },
          }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: t("breadcrumbHome"),
          item: absoluteUrl(localePath(locale, "/")),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: tHub("title"),
          item: hubUrl,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: title,
          item: pageUrl,
        },
      ],
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <div className="site-dark page-band -mt-12 mb-10 pb-10 pt-8 sm:pb-12 sm:pt-12">
          <nav
            aria-label={t("breadcrumbLabel")}
            className="text-sm text-[var(--ink-muted)]"
          >
            <Link href="/" className="hover:text-[var(--ink)]">
              {t("breadcrumbHome")}
            </Link>
            <span aria-hidden className="mx-2">
              /
            </span>
            <Link href="/paslaugos" className="hover:text-[var(--ink)]">
              {tHub("title")}
            </Link>
            <span aria-hidden className="mx-2">
              /
            </span>
            <span>{title}</span>
          </nav>

          <h1 className="mt-6 font-heading text-4xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)]">
            {tPage("intro")}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <Button
              asChild
              className="h-12 w-full rounded-lg px-7 text-base font-semibold sm:w-auto"
            >
              <Link
                prefetch={false}
                href={{
                  pathname: "/uzklausa",
                  query: { category: category.id },
                }}
              >
                {t("cta")}
              </Link>
            </Button>
            <p className="text-center text-sm text-[var(--ink-muted)] sm:text-left">
              {tHero("formMicrocopy")}
            </p>
          </div>
          </div>

          <section className="mt-10">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {t("calloutTitle")}
            </h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-[var(--ink-muted)]">
              {tPage("callout")}
            </p>
          </section>

          <section className="mt-10">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {t("pricesTitle")}
            </h2>
            <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--line)]">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-[var(--surface)] text-[var(--ink-muted)]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("priceColJob")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("priceColPrice")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      {t("priceColDuration")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pricedProblems.map((problem) => (
                    <tr
                      key={problem.id}
                      className="border-t border-[var(--line)]"
                    >
                      <th
                        scope="row"
                        className="px-4 py-3 font-normal text-[var(--ink)]"
                      >
                        <Link
                          href={problemHref(category.id, problem.id, locale)}
                          className="hover:text-[var(--pine)] hover:underline"
                        >
                          {problem.label}
                        </Link>
                      </th>
                      <td className="px-4 py-3 font-medium text-[var(--ink)]">
                        {problem.price}
                      </td>
                      <td className="px-4 py-3 text-[var(--ink-muted)]">
                        {problem.duration}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
              {t("priceDisclaimer")}
            </p>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              {t("otherJobsNote")}
            </p>
          </section>

          <section className="mt-10">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {t("pricingTitle")}
            </h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-[var(--ink-muted)]">
              {tPage("pricing")}
            </p>
          </section>

          <section className="mt-10">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {t("prepareTitle")}
            </h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-[var(--ink-muted)]">
              {tPage("prepare")}
            </p>
          </section>

          <section className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {t("faqTitle")}
            </h2>
            <div className="mt-4 divide-y divide-[var(--line)]">
              {faq.map((item, index) => (
                <details key={FAQ_KEYS[index]} className="group">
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

          <section className="site-dark mt-12 rounded-xl bg-[var(--night)] p-6 sm:p-8">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {t("needHelpTitle")}
            </h2>
            <p className="mt-2 text-[var(--ink-muted)]">{t("needHelpText")}</p>
            <Button asChild className="mt-6 h-11 rounded-lg px-6 text-base">
              <Link
                prefetch={false}
                href={{
                  pathname: "/uzklausa",
                  query: { category: category.id },
                }}
              >
                {t("cta")}
              </Link>
            </Button>
          </section>

          <section className="mt-12">
            <h2 className="font-heading text-xl font-extrabold text-[var(--ink)]">
              {t("relatedTitle")}
            </h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {related.map((sibling) => (
                <li key={sibling.id}>
                  <Link
                    href={categoryHref(sibling.id, locale)}
                    className="inline-block rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--ink)] transition hover:border-[var(--pine)]/40 hover:text-[var(--pine)]"
                  >
                    {tNames(sibling.id)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </PageEnter>
      </main>
      <SiteFooter />
      {/* Room for the phone request bar so it never covers the footer. */}
      <div aria-hidden className="h-20 bg-[var(--night)] lg:hidden" />
      <StickyCta label={tHeader("cta")} query={{ category: category.id }} />
    </div>
  );
}
