import type { Metadata } from "next";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { HomeHero } from "@/components/home/home-hero";
import { StepsSection } from "@/components/home/steps-section";
import { ConversionSection } from "@/components/home/conversion-section";
import { homeFaqs, SeoContent } from "@/components/home/seo-content";
import { JsonLd } from "@/components/seo/json-ld";
import {
  absoluteUrl,
  createPageMetadata,
  DEFAULT_DESCRIPTION,
  SITE_NAME,
} from "@/lib/seo";

export const metadata: Metadata = {
  ...createPageMetadata({
    title: "Meistrai namams Vilniuje",
    description: DEFAULT_DESCRIPTION,
    path: "/",
  }),
  title: {
    absolute: "Meistrai namams Vilniuje | Atvažiuoja.lt",
  },
};

export default function HomePage() {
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
      inLanguage: "lt-LT",
      publisher: {
        "@id": absoluteUrl("/#organization"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Service",
      "@id": absoluteUrl("/#service"),
      name: "Namų ir sodo meistrų paieška Vilniuje",
      description: DEFAULT_DESCRIPTION,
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
      mainEntity: homeFaqs.map((faq) => ({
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
