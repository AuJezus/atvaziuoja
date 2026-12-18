import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { categories, WORK_HOUR_END, WORK_HOUR_START } from "@/config/catalog";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { HomeHero } from "@/components/home/home-hero";
import { StepsSection } from "@/components/home/steps-section";
import { ProsBand } from "@/components/home/pros-band";
import { ReviewsSection } from "@/components/home/reviews-section";
import { StickyCta } from "@/components/layout/sticky-cta";
import { SeoContent } from "@/components/home/seo-content";
import { GoogleAds } from "@/components/seo/google-ads";
import { JsonLd } from "@/components/seo/json-ld";
import {
  absoluteUrl,
  createPageMetadata,
  HREFLANG,
  localePath,
  SITE_NAME,
  SITE_PHONE,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

// The page shows customer reviews from the database. A new or hidden review
// rebuilds it at once; the hourly refresh is only the safety net.
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });

  // The layout's title template does not apply to a page in the same route
  // segment, so the brand suffix has to be part of the string. Feeding the
  // same value to createPageMetadata keeps the document title and the social
  // title identical instead of drifting apart.
  return createPageMetadata({
    locale,
    title: t("defaultTitle"),
    description: t("home.description"),
    path: "/",
  });
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "home.faq" });
  const tMeta = await getTranslations({ locale, namespace: "meta" });
  const tCatalog = await getTranslations({ locale, namespace: "catalog" });
  const tHeader = await getTranslations({ locale, namespace: "header" });

  const faqs = (["1", "2", "3", "4"] as const).map((n) => ({
    question: t(`q${n}`),
    answer: t(`a${n}`),
  }));

  const serviceTypes = categories
    .filter((category) => category.id !== "nezinau")
    .map((category) => tCatalog(`categories.${category.id}.label`));

  const pad = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

  const structuredData = [
    {
      "@context": "https://schema.org",
      // LocalBusiness subtype: a Vilnius home-services marketplace fits this
      // far better than a generic Organization. Same @id so the `provider`
      // reference on every category page still resolves.
      "@type": "HomeAndConstructionBusiness",
      "@id": absoluteUrl("/#organization"),
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/brand/atvaziuoja-mark.svg"),
      image: absoluteUrl("/brand/atvaziuoja-mark.svg"),
      sameAs: [
        "https://www.facebook.com/atvaziuoja.lt",
        "https://www.instagram.com/atvaziuoja.lt/",
      ],
      email: "labas@atvaziuoja.lt",
      telephone: SITE_PHONE,
      priceRange: "€€",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Vilnius",
        addressCountry: "LT",
      },
      areaServed: {
        "@type": "City",
        name: "Vilnius",
      },
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ],
          opens: pad(WORK_HOUR_START),
          closes: pad(WORK_HOUR_END),
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": absoluteUrl(`/#website-${locale}`),
      name: SITE_NAME,
      url: absoluteUrl(localePath(locale, "/")),
      inLanguage: HREFLANG[locale],
      publisher: {
        "@id": absoluteUrl("/#organization"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Service",
      "@id": absoluteUrl(`${localePath(locale, "/")}#service`),
      name: tMeta("home.title"),
      description: tMeta("defaultDescription"),
      provider: {
        "@id": absoluteUrl("/#organization"),
      },
      areaServed: {
        "@type": "City",
        name: "Vilnius",
      },
      serviceType: serviceTypes,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <GoogleAds />
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main>
        <HomeHero />
        <StepsSection />
        <ReviewsSection />
        <SeoContent />
        <ProsBand />
      </main>
      <SiteFooter />
      {/* Room for the phone request bar so it never covers the footer. */}
      <div aria-hidden className="h-20 bg-[var(--night)] lg:hidden" />
      <StickyCta label={tHeader("cta")} />
    </div>
  );
}
