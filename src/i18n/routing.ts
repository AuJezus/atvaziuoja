import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["lt", "en", "ru"],
  defaultLocale: "lt",
  localePrefix: "as-needed",
  localeDetection: false,
  // Middleware Link headers only swap path templates, not localized
  // [category]/[problem] params — that emits 404 hreflang URLs. HTML +
  // sitemap alternates from createPageMetadata stay the source of truth.
  alternateLinks: false,
  pathnames: {
    "/": "/",
    "/paslaugos": {
      en: "/services",
      ru: "/услуги",
    },
    "/paslaugos/[category]": {
      en: "/services/[category]",
      ru: "/услуги/[category]",
    },
    "/paslaugos/[category]/[problem]": {
      en: "/services/[category]/[problem]",
      ru: "/услуги/[category]/[problem]",
    },
    "/uzklausa": {
      en: "/request",
      ru: "/заявка",
    },
    // ASCII in RU — this URL is SMS'd/emailed; Cyrillic percent-encodes poorly.
    "/uzklausa/[code]": {
      en: "/request/[code]",
      ru: "/zayavka/[code]",
    },
    "/kaip-veikia": {
      en: "/how-it-works",
      ru: "/как-это-работает",
    },
    "/kainos": {
      en: "/prices",
      ru: "/цены",
    },
    "/kontaktai": {
      en: "/contacts",
      ru: "/контакты",
    },
    "/meistrams": {
      en: "/for-pros",
      ru: "/мастерам",
    },
    "/uzsienieciams": {
      en: "/english-speaking-handyman-vilnius",
      ru: "/мастер-на-русском-вильнюс",
    },
    "/partneriams": {
      en: "/partners",
      ru: "/партнерам",
    },
    "/privatumas": {
      en: "/privacy",
      ru: "/конфиденциальность",
    },
    "/salygos": {
      en: "/terms",
      ru: "/условия",
    },
  },
});

export type Locale = (typeof routing.locales)[number];
