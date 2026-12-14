import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { JsonLd } from "@/components/seo/json-ld";
import {
  absoluteUrl,
  breadcrumbList,
  createPageMetadata,
  localePath,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.kaipVeikia" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/kaip-veikia",
  });
}

export default async function KaipVeikiaPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "howItWorks" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });

  const pageUrl = absoluteUrl(localePath(locale, "/kaip-veikia"));
  const steps = [1, 2, 3] as const;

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
      "@type": "HowTo",
      name: t("title"),
      url: pageUrl,
      step: steps.map((step, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: t(`step${step}Title`),
        text: t(`step${step}Text`),
        url: `${pageUrl}#step-${step}`,
      })),
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-10 sm:px-6 sm:pt-16">
        <PageEnter>
          <div className="site-dark page-band -mt-10 sm:-mt-16 mb-10 pb-10 pt-8 sm:pb-12 sm:pt-12">
          <h1 className="font-heading text-4xl font-extrabold leading-none tracking-[-0.02em] sm:text-6xl">
            {t("title")}
          </h1>
          </div>
          <ol className="grid sm:grid-cols-3">
            {steps.map((step) => (
              <li
                key={step}
                id={`step-${step}`}
                className="flex gap-5 border-b border-[var(--line)] py-6 sm:block sm:border-b-0 sm:pr-8"
              >
                <span
                  aria-hidden
                  className="font-heading text-6xl font-extrabold leading-none text-[var(--ink)] sm:text-7xl"
                >
                  {step}
                </span>
                <div className="sm:mt-4">
                  <h2 className="text-xl font-bold text-[var(--ink)]">
                    {t(`step${step}Title`).replace(/^\d+\.\s*/, "")}
                  </h2>
                  <p className="mt-2 leading-relaxed text-[var(--ink-muted)]">
                    {t(`step${step}Text`)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href="/uzklausa"
            className="mt-10 inline-flex min-h-14 items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-8 text-lg font-bold text-[var(--primary-foreground)] transition hover:opacity-90 max-sm:w-full"
          >
            {t("cta")}
          </Link>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
