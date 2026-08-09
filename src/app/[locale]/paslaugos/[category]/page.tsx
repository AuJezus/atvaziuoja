import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { categories, getCategory } from "@/config/catalog";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageEnter } from "@/components/layout/page-enter";
import { JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { absoluteUrl, createPageMetadata, localePath } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale; category: string }>;
};

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    categories
      .filter((category) => category.id !== "nezinau")
      .map((category) => ({ locale, category: category.id })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category: categoryId } = await params;
  const category = getCategory(categoryId);
  const tMeta = await getTranslations({ locale, namespace: "meta.service" });

  if (!category || category.id === "nezinau") {
    return createPageMetadata({
      locale,
      title: tMeta("notFoundTitle"),
      description: tMeta("notFoundDescription"),
      path: `/paslaugos/${categoryId}`,
      noIndex: true,
    });
  }

  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });
  const title = tNames(category.id);
  const details = tCatalog(`categories.${category.id}.description`);

  return createPageMetadata({
    locale,
    title,
    description: tMeta("description", {
      title,
      details: details.toLowerCase(),
    }),
    path: `/paslaugos/${category.id}`,
  });
}

export default async function ServicePage({ params }: Props) {
  const { locale, category: categoryId } = await params;
  const category = getCategory(categoryId);

  if (!category || category.id === "nezinau") notFound();

  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "servicePage" });
  const tMeta = await getTranslations({ locale, namespace: "meta.service" });
  const tNames = await getTranslations({ locale, namespace: "serviceNames" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });

  const title = tNames(category.id);
  const details = tCatalog(`categories.${category.id}.description`);
  const path = `/paslaugos/${category.id}`;
  const description = tMeta("description", {
    title,
    details: details.toLowerCase(),
  });

  const problems = category.problems
    .filter((problem) => problem.id !== "nezinau" && problem.id !== "kiti")
    .map((problem) => ({
      id: problem.id,
      label: tCatalog(`problems.${category.id}.${problem.id}`),
    }));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: title,
      description,
      url: absoluteUrl(localePath(locale, path)),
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
          name: title,
          item: absoluteUrl(localePath(locale, path)),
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
            <span>{title}</span>
          </nav>

          <h1 className="mt-6 font-heading text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-[var(--ink-muted)]">
            {t("lead")}
          </p>

          <section className="mt-10">
            <h2 className="font-heading text-2xl font-semibold text-[var(--ink)]">
              {t("helpTitle")}
            </h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {problems.map((problem) => (
                <li
                  key={problem.id}
                  className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-[var(--ink)]"
                >
                  {problem.label}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-10 rounded-3xl bg-[var(--pine-soft)] p-6 sm:p-8">
            <h2 className="font-heading text-2xl font-semibold text-[var(--ink)]">
              {t("needHelpTitle")}
            </h2>
            <p className="mt-2 text-[var(--ink-muted)]">{t("needHelpText")}</p>
            <Button asChild className="mt-6 rounded-full px-6">
              <Link href={`/uzklausa?category=${category.id}`}>
                {t("cta")}
              </Link>
            </Button>
          </section>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
