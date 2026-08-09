import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { Button } from "@/components/ui/button";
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
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <ol className="mt-8 space-y-6 text-[var(--ink-muted)]">
            {steps.map((step) => (
              <li key={step} id={`step-${step}`}>
                <strong className="text-[var(--ink)]">
                  {t(`step${step}Title`)}
                </strong>
                <p className="mt-1">{t(`step${step}Text`)}</p>
              </li>
            ))}
          </ol>
          <Button asChild className="mt-10 rounded-full">
            <Link href="/uzklausa">{t("cta")}</Link>
          </Button>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
