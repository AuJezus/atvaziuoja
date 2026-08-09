import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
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
