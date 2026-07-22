import type { Metadata } from "next";
import { routing, type Locale } from "@/i18n/routing";

export const SITE_NAME = "Atvažiuoja.lt";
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

/** Path with locale prefix ("as-needed": lt stays unprefixed). */
export function localePath(locale: Locale, path: string) {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === routing.defaultLocale) return clean;
  return `/${locale}${clean === "/" ? "" : clean}`;
}

export function languageAlternates(path: string) {
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) {
    languages[HREFLANG[locale]] = localePath(locale, path);
  }
  // Default (lt) version for unmatched languages
  languages["x-default"] = localePath(routing.defaultLocale, path);
  return languages;
}

type PageMetadata = {
  locale: Locale;
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
};

export function createPageMetadata({
  locale,
  title,
  description,
  path,
  noIndex = false,
}: PageMetadata): Metadata {
  const canonicalPath = localePath(locale, path);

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
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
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

export function absoluteUrl(path = "/") {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
