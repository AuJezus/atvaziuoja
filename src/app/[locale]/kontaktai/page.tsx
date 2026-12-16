import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { JsonLd } from "@/components/seo/json-ld";
import {
  SITE_PHONE,
  SITE_PHONE_DISPLAY,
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
  const t = await getTranslations({ locale, namespace: "meta.kontaktai" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/kontaktai",
  });
}

export default async function KontaktaiPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "contacts" });
  const tHub = await getTranslations({ locale, namespace: "servicesHub" });

  const pageUrl = absoluteUrl(localePath(locale, "/kontaktai"));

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
      "@type": "ContactPage",
      name: t("title"),
      url: pageUrl,
      // Reference the business entity defined on the home page.
      mainEntity: { "@id": absoluteUrl("/#organization") },
    },
  ];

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
          <p className="mt-4 text-[var(--ink-muted)]">{t("lead")}</p>
          </div>
          <ul className="mt-6 space-y-2 text-[var(--ink)]">
            <li>
              {t("phoneLabel")}{" "}
              <a className="underline" href={`tel:${SITE_PHONE}`}>
                {SITE_PHONE_DISPLAY}
              </a>
            </li>
            <li>
              {t("emailLabel")}{" "}
              <a className="underline" href="mailto:labas@atvaziuoja.lt">
                labas@atvaziuoja.lt
              </a>
            </li>
            <li>{t("cityLabel")}</li>
          </ul>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
