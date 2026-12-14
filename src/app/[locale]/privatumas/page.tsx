import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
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
  const t = await getTranslations({ locale, namespace: "meta.privatumas" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/privatumas",
  });
}

const SECTION_KEYS = [
  "controller",
  "what",
  "why",
  "ai",
  "sharing",
  "pros",
  "retention",
  "rights",
  "cookies",
] as const;

export default async function PrivatumasPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "privacy" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });

  const structuredData = breadcrumbList([
    { name: tHub("breadcrumbHome"), url: absoluteUrl(localePath(locale, "/")) },
    {
      name: t("title"),
      url: absoluteUrl(localePath(locale, "/privatumas")),
    },
  ]);

  return (
    <div className="flex min-h-full flex-col">
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <div className="site-dark page-band -mt-12 mb-10 pb-10 pt-8 sm:pb-12 sm:pt-12">
          <h1 className="font-heading text-3xl font-extrabold tracking-tight">
            {t("title")}
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">{t("updated")}</p>
          </div>
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-[var(--ink-muted)]">
            {SECTION_KEYS.map((key) => (
              <p key={key}>{t(`sections.${key}`)}</p>
            ))}
            <p>
              {t("contactLead")}{" "}
              <a
                className="font-medium text-[var(--pine)] underline-offset-2 hover:underline"
                href="mailto:labas@atvaziuoja.lt"
              >
                labas@atvaziuoja.lt
              </a>
              .
            </p>
          </div>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
