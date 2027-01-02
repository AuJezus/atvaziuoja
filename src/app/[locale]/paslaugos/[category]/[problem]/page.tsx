import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import {
  getCategory,
  getProblem,
  isPublicProblem,
  publicProblems,
} from "@/config/catalog";
import {
  categoryFromSlug,
  categorySlug,
  publicCategoryIds,
} from "@/config/category-slugs";
import { problemFromSlug, problemSlug } from "@/config/problem-slugs";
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

type Props = {
  params: Promise<{ locale: Locale; category: string; problem: string }>;
};

function resolveProblemId(
  categoryId: string | null,
  problemSlugParam: string,
  locale: Locale,
) {
  if (!categoryId) return null;
  return problemFromSlug(categoryId, problemSlugParam, locale);
}

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    publicCategoryIds.flatMap((categoryId) =>
      publicProblems(categoryId).map((problem) => ({
        locale,
        category: categorySlug(categoryId, locale),
        problem: problemSlug(categoryId, problem.id, locale),
      })),
    ),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category: categorySlugParam, problem: problemSlugParam } =
    await params;
  const categoryId = categoryFromSlug(categorySlugParam, locale);
  const problemId = resolveProblemId(categoryId, problemSlugParam, locale);
  const tMeta = await getTranslations({ locale, namespace: "meta.problem" });

  if (
    !categoryId ||
    !problemId ||
    !isPublicProblem(categoryId, problemId)
  ) {
    return createPageMetadata({
      locale,
      title: tMeta("notFoundTitle"),
      description: tMeta("notFoundDescription"),
      path: {
        pathname: "/paslaugos/[category]/[problem]",
        params: { category: categorySlugParam, problem: problemSlugParam },
      },
      noIndex: true,
    });
  }

  const tPage = await getTranslations({
    locale,
    namespace: `problemPages.${categoryId}.${problemId}`,
  });
  const title = tPage("title");
  // Prefer per-problem meta when present (filled by message generator).
  const description = tPage.has("metaDescription")
    ? tPage("metaDescription")
    : tMeta("description", { title });

  // Search-result title carries the price; the bare title stays the <h1>.
  const metaTitle = tPage.has("metaTitle") ? tPage("metaTitle") : title;
  const metadata = createPageMetadata({
    locale,
    title: metaTitle,
    description,
    path: (alternate) => problemHref(categoryId, problemId, alternate),
  });

  // Long titles drop the " | Atvažiuoja.lt" suffix so the price is not cut off.
  return metaTitle.length > 50
    ? { ...metadata, title: { absolute: metaTitle } }
    : metadata;
}

export default async function ProblemPage({ params }: Props) {
  const { locale, category: categorySlugParam, problem: problemSlugParam } =
    await params;
  const categoryId = categoryFromSlug(categorySlugParam, locale);
  const problemId = resolveProblemId(categoryId, problemSlugParam, locale);
  const category = categoryId ? getCategory(categoryId) : null;
  const problem =
    categoryId && problemId && isPublicProblem(categoryId, problemId)
      ? getProblem(categoryId, problemId)
      : null;

  if (!category || !problem || !categoryId || !problemId) notFound();

  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "problemPage" });
  const tHeader = await getTranslations({ locale, namespace: "header" });
  const tHero = await getTranslations({ locale, namespace: "home.hero" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });
  const tMeta = await getTranslations({ locale, namespace: "meta.problem" });
  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });
  const tPage = await getTranslations({
    locale,
    namespace: `problemPages.${categoryId}.${problemId}`,
  });
  const bands = await getBandLabels(locale);

  const title = tPage("title");
  const categoryTitle = tNames(categoryId);
  const problemLabel = tCatalog(`problems.${categoryId}.${problemId}`);
  const pageUrl = absoluteUrl(
    localePath(locale, problemHref(categoryId, problemId, locale)),
  );
  const categoryUrl = absoluteUrl(
    localePath(locale, categoryHref(categoryId, locale)),
  );
  const hubUrl = absoluteUrl(localePath(locale, "/paslaugos"));
  const description = tPage.has("metaDescription")
    ? tPage("metaDescription")
    : tMeta("description", { title });

  const price = formatPriceBand(problem.priceFrom, problem.priceTo, bands);
  const duration = formatDurationBand(
    problem.durationFrom,
    problem.durationTo,
    problem.durationUnit,
    bands,
  );

  const whatWeDo = tPage.raw("whatWeDo") as string[];
  const guide = tPage.has("guide")
    ? (tPage.raw("guide") as { heading: string; paragraphs: string[] }[])
    : [];
  const faq = FAQ_KEYS.map((n) => ({
    question: tPage(`faq.q${n}`),
    answer: tPage(`faq.a${n}`),
  }));

  const siblings = publicProblems(categoryId)
    .filter((item) => item.id !== problemId);

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: title,
      description,
      url: pageUrl,
      areaServed: { "@type": "City", name: "Vilnius" },
      provider: {
        "@type": "Organization",
        "@id": absoluteUrl("/#organization"),
        name: "Atvažiuoja.lt",
        url: absoluteUrl("/"),
      },
      serviceType: problemLabel,
      ...(problem.priceFrom != null
        ? {
            offers: {
              "@type": "Offer",
              priceCurrency: "EUR",
              priceSpecification: {
                "@type": "PriceSpecification",
                priceCurrency: "EUR",
                minPrice: problem.priceFrom,
                maxPrice: problem.priceTo ?? problem.priceFrom,
              },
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
        acceptedAnswer: { "@type": "Answer", text: item.answer },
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
          name: categoryTitle,
          item: categoryUrl,
        },
        {
          "@type": "ListItem",
          position: 4,
          name: problemLabel,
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
          {/* On phones the price and the button come before the long intro,
              so a visitor from search sees them without scrolling. */}
          <div className="site-dark page-band -mt-12 mb-10 flex flex-col pb-10 pt-8 sm:pb-12 sm:pt-12">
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
            <Link
              href={categoryHref(categoryId, locale)}
              className="hover:text-[var(--ink)]"
            >
              {categoryTitle}
            </Link>
            <span aria-hidden className="mx-2">
              /
            </span>
            <span>{problemLabel}</span>
          </nav>

          <h1 className="mt-6 font-heading text-4xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)] max-sm:order-last max-sm:mt-8 max-sm:text-base">
            {tPage("intro")}
          </p>

          {(price || duration) && (
            <dl className="mt-6 grid gap-4 rounded-2xl sm:mt-8 max-sm:grid-cols-2 border border-[var(--line)] bg-[var(--surface)] p-5 sm:grid-cols-2">
              {price ? (
                <div>
                  <dt className="text-sm text-[var(--ink-muted)]">
                    {t("priceLabel")}
                  </dt>
                  <dd className="mt-1 text-xl font-semibold text-[var(--ink)]">
                    {price}
                  </dd>
                </div>
              ) : null}
              {duration ? (
                <div>
                  <dt className="text-sm text-[var(--ink-muted)]">
                    {t("durationLabel")}
                  </dt>
                  <dd className="mt-1 text-xl font-semibold text-[var(--ink)]">
                    {duration}
                  </dd>
                </div>
              ) : null}
              <p className="col-span-2 text-xs leading-relaxed text-[var(--ink-muted)]">
                {t("priceDisclaimer")}
              </p>
            </dl>
          )}

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <Button
              asChild
              className="h-12 w-full rounded-lg px-7 text-base font-semibold sm:w-auto"
            >
              <Link
                prefetch={false}
                href={{
                  pathname: "/uzklausa",
                  query: { category: categoryId, problems: problemId },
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

          <section className="mt-12">
            <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
              {t("whatWeDoTitle")}
            </h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[var(--ink-muted)]">
              {whatWeDo.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          {guide.map((section) => (
            <section key={section.heading} className="mt-12">
              <h2 className="font-heading text-2xl font-extrabold text-[var(--ink)]">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p
                  key={paragraph}
                  className="mt-4 max-w-2xl leading-relaxed text-[var(--ink-muted)]"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}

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
                  query: { category: categoryId, problems: problemId },
                }}
              >
                {t("cta")}
              </Link>
            </Button>
          </section>

          {siblings.length > 0 ? (
            <section className="mt-12">
              <h2 className="font-heading text-xl font-extrabold text-[var(--ink)]">
                {t("relatedTitle")}
              </h2>
              <ul className="mt-4 flex flex-wrap gap-3">
                {siblings.map((sibling) => (
                  <li key={sibling.id}>
                    <Link
                      href={problemHref(categoryId, sibling.id, locale)}
                      className="inline-block rounded-lg border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--ink)] transition hover:border-[var(--pine)]/40 hover:text-[var(--pine)]"
                    >
                      {tCatalog(`problems.${categoryId}.${sibling.id}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </PageEnter>
      </main>
      <SiteFooter />
      {/* Room for the phone request bar so it never covers the footer. */}
      <div aria-hidden className="h-20 bg-[var(--night)] lg:hidden" />
      <StickyCta
        label={tHeader("cta")}
        query={{ category: categoryId, problems: problemId }}
      />
    </div>
  );
}
