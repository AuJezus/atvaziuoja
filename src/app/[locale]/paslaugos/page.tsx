import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { publicCategoryIds, categorySlug } from "@/config/category-slugs";
import { categoryIcons } from "@/config/category-icons";
import { hubProblemsByCategory } from "@/config/popular-jobs";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageEnter } from "@/components/layout/page-enter";
import { JsonLd } from "@/components/seo/json-ld";
import { categoryHref, problemHref } from "@/lib/service-hrefs";
import {
  absoluteUrl,
  createPageMetadata,
  localePath,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.servicesHub" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/paslaugos",
  });
}

export default async function ServicesHubPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "servicesHub" });
  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  const hubUrl = absoluteUrl(localePath(locale, "/paslaugos"));
  const homeUrl = absoluteUrl(localePath(locale, "/"));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: t("breadcrumbHome"),
          item: homeUrl,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: t("title"),
          item: hubUrl,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: t("title"),
      itemListElement: publicCategoryIds.map((id, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: tNames(id),
        item: absoluteUrl(localePath(locale, categoryHref(id, locale))),
      })),
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6">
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
            <span>{t("title")}</span>
          </nav>

          <h1 className="mt-6 font-heading text-4xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)]">
            {t("intro")}
          </p>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {publicCategoryIds.map((id) => {
              const Icon = categoryIcons[id];
              const problems = hubProblemsByCategory[id] ?? [];
              return (
                <li
                  key={id}
                  className="flex h-full flex-col rounded-xl border border-[var(--line)] bg-[var(--popover)] p-5"
                >
                  <Link
                    href={{
                      pathname: "/paslaugos/[category]",
                      params: { category: categorySlug(id, locale) },
                    }}
                    className="group flex items-center gap-4 sm:block"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[var(--night)] text-[var(--hivis)]">
                      <Icon className="size-5" strokeWidth={1.9} />
                    </span>
                    <span className="block">
                    <h2 className="font-bold text-[var(--ink)] group-hover:text-[var(--pine)] sm:mt-5">
                      {tNames(id)}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">
                      {tCatalog(`categories.${id}.description`)}
                    </p>
                    </span>
                  </Link>
                  {problems.length > 0 ? (
                    <ul className="mt-4 border-t border-[var(--line)] pt-2">
                      {problems.map((problemId) => (
                        <li key={problemId}>
                          <Link
                            href={problemHref(id, problemId, locale)}
                            className="inline-block py-2 text-sm text-[var(--ink-muted)] transition hover:text-[var(--pine)]"
                          >
                            {tCatalog(`problems.${id}.${problemId}`)}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
