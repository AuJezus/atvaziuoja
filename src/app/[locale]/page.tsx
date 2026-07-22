import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { HomeHero } from "@/components/home/home-hero";
import { StepsSection } from "@/components/home/steps-section";
import { ConversionSection } from "@/components/home/conversion-section";
import { SeoContent } from "@/components/home/seo-content";
import { JsonLd } from "@/components/seo/json-ld";
import {
  absoluteUrl,
  createPageMetadata,
  HREFLANG,
  localePath,
  SITE_NAME,
} from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });

  return {
    ...createPageMetadata({
      locale,
      title: t("home.title"),
      description: t("defaultDescription"),
      path: "/",
    }),
    title: {
      absolute: t("defaultTitle"),
    },
  };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "home.faq" });
  const tMeta = await getTranslations({ locale, namespace: "meta" });

  const faqs = (["1", "2", "3", "4"] as const).map((n) => ({
    question: t(`q${n}`),
    answer: t(`a${n}`),
  }));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": absoluteUrl("/#organization"),
      name: SITE_NAME,
      url: absoluteUrl("/"),
      logo: absoluteUrl("/brand/atvaziuoja-mark.svg"),
      email: "labas@atvaziuoja.lt",
      areaServed: {
        "@type": "City",
        name: "Vilnius",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: SITE_NAME,
      url: absoluteUrl("/"),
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
      serviceType: [
        "Santechnikos darbai",
        "Elektros darbai",
        "Baldų darbai",
        "Dažymo darbai",
        "Namų valymas",
        "Sodo darbai",
      ],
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
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main>
        <HomeHero />
        <StepsSection />
        <ConversionSection />
        <SeoContent />
      </main>
      <SiteFooter />
    </div>
  );
}
