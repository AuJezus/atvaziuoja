import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";

export const SITE_NAME = "Atvažiuoja.lt";
/** The business line: shown on the contact page and to Google. */
export const SITE_PHONE = "+37069539300";
export const SITE_PHONE_DISPLAY = "+370 695 39300";
export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "https://atvaziuoja.lt"
).replace(/\/$/, "");

export const OG_LOCALES: Record<Locale, string> = {
  lt: "lt_LT",
  en: "en_US",
  ru: "ru_RU",
};

export const HREFLANG: Record<Locale, string> = {
  lt: "lt-LT",
  en: "en",
  ru: "ru",
};

export type Href = Parameters<typeof getPathname>[0]["href"];

export function localePath(locale: Locale, href: Href) {
  return getPathname({ locale, href });
}

/** Href, or a per-locale resolver (for translated category slugs). */
export type LocalizedHref = Href | ((locale: Locale) => Href);

function hrefFor(path: LocalizedHref, locale: Locale): Href {
  return typeof path === "function" ? path(locale) : path;
}

export function languageAlternates(path: LocalizedHref) {
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) {
    languages[HREFLANG[locale]] = localePath(locale, hrefFor(path, locale));
  }
  const fallback = routing.defaultLocale;
  languages["x-default"] = localePath(fallback, hrefFor(path, fallback));
  return languages;
}

type PageMetadata = {
  locale: Locale;
  title: string;
  description: string;
  path: LocalizedHref;
  noIndex?: boolean;
};

export function createPageMetadata({
  locale,
  title,
  description,
  path,
  noIndex = false,
}: PageMetadata): Metadata {
  const canonicalPath = localePath(locale, hrefFor(path, locale));
  // Locale OG route lives under app/[locale]/opengraph-image.tsx
  const ogImagePath =
    locale === routing.defaultLocale
      ? "/opengraph-image"
      : `/${locale}/opengraph-image`;
  const ogImage = {
    url: absoluteUrl(ogImagePath),
    width: 1200,
    height: 630,
    alt: SITE_NAME,
  };

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages: languageAlternates(path),
    },
    openGraph: {
      title,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      locale: OG_LOCALES[locale],
      alternateLocale: routing.locales
        .filter((l) => l !== locale)
        .map((l) => OG_LOCALES[l]),
      type: "website",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.url],
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          nocache: true,
          googleBot: {
            index: false,
            follow: false,
            noimageindex: true,
          },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}

export function breadcrumbList(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function absoluteUrl(path = "/") {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  // Next renders the root canonical without a trailing slash; match it so
  // sitemap/JSON-LD URLs are byte-identical to the canonical.
  return `${SITE_URL}${normalized === "/" ? "" : normalized}`;
}
