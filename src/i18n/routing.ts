import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["lt", "en", "ru"],
  defaultLocale: "lt",
  // lt stays at "/", en/ru get a prefix — existing URLs are unchanged.
  localePrefix: "as-needed",
  // No Accept-Language redirects: crawlers and users always get lt at "/",
  // language is switched explicitly. Best for SEO.
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
