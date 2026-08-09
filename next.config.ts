import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { routing } from "./src/i18n/routing";
import { categorySlugs, publicCategoryIds } from "./src/config/category-slugs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const TRANSLATED = ["en", "ru"] as const;

const SERVICES_SEGMENT = Object.fromEntries(
  TRANSLATED.map((locale) => [
    locale,
    routing.pathnames["/paslaugos/[category]"][locale].split("/")[1],
  ]),
) as Record<(typeof TRANSLATED)[number], string>;

/** Permanent redirects for old Lithuanian EN/RU paths (next-intl only does 307). */
function legacyUrlRedirects() {
  const categoryRedirects = publicCategoryIds.flatMap((id) =>
    TRANSLATED.map((locale) => ({
      source: `/${locale}/:segment(paslaugos|${SERVICES_SEGMENT[locale]})/${categorySlugs[id].lt}`,
      destination: `/${locale}/${SERVICES_SEGMENT[locale]}/${categorySlugs[id][locale]}`,
      permanent: true,
    })),
  );

  const segmentRedirects = Object.entries(routing.pathnames).flatMap(
    ([internal, localized]) => {
      if (typeof localized === "string" || internal.startsWith("/paslaugos"))
        return [];

      return TRANSLATED.flatMap((locale) => {
        const target = localized[locale];
        if (!target || target === internal) return [];
        const params = (path: string) => path.replace(/\[(\w+)\]/g, ":$1");
        return [
          {
            source: `/${locale}${params(internal)}`,
            destination: `/${locale}${params(target)}`,
            permanent: true,
          },
        ];
      });
    },
  );

  return [...categoryRedirects, ...segmentRedirects];
}

const nextConfig: NextConfig = {
  async redirects() {
    return legacyUrlRedirects();
  },
  serverExternalPackages: ["@libsql/client"],
  experimental: {
    inlineCss: true,
    serverActions: {
      // Wizard submit includes inline photo data URLs.
      bodySizeLimit: "6mb",
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
};

export default withNextIntl(nextConfig);
