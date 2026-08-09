import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { routing } from "./src/i18n/routing";
import { categorySlugs, publicCategoryIds } from "./src/config/category-slugs";
import { problemSlugKeys, problemSlugs } from "./src/config/problem-slugs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const TRANSLATED = ["en", "ru"] as const;

const SERVICES_SEGMENT = Object.fromEntries(
  TRANSLATED.map((locale) => [
    locale,
    routing.pathnames["/paslaugos"][locale].replace(/^\//, ""),
  ]),
) as Record<(typeof TRANSLATED)[number], string>;

/** Permanent redirects for old Lithuanian EN/RU paths (next-intl only does 307). */
function legacyUrlRedirects() {
  const hubRedirects = TRANSLATED.map((locale) => ({
    source: `/${locale}/paslaugos`,
    destination: `/${locale}/${SERVICES_SEGMENT[locale]}`,
    permanent: true,
  }));

  const categoryRedirects = publicCategoryIds.flatMap((id) =>
    TRANSLATED.map((locale) => ({
      source: `/${locale}/:segment(paslaugos|${SERVICES_SEGMENT[locale]})/${categorySlugs[id].lt}`,
      destination: `/${locale}/${SERVICES_SEGMENT[locale]}/${categorySlugs[id][locale]}`,
      permanent: true,
    })),
  );

  // LT problem id under LT or localized category → localized category + problem slug.
  const problemRedirects = problemSlugKeys.flatMap((key) => {
    const [categoryId] = key.split(".") as [
      (typeof publicCategoryIds)[number],
      string,
    ];
    return TRANSLATED.flatMap((locale) => {
      const ltProblem = problemSlugs[key].lt;
      const localizedProblem = problemSlugs[key][locale];
      if (ltProblem === localizedProblem) return [];

      const dest = `/${locale}/${SERVICES_SEGMENT[locale]}/${categorySlugs[categoryId][locale]}/${localizedProblem}`;
      const categorySegment = `(${categorySlugs[categoryId].lt}|${categorySlugs[categoryId][locale]})`;

      return [
        {
          source: `/${locale}/:segment(paslaugos|${SERVICES_SEGMENT[locale]})/${categorySegment}/${ltProblem}`,
          destination: dest,
          permanent: true,
        },
      ];
    });
  });

  // LT category + already-localized problem (edge case) → fully localized.
  const mixedCategoryRedirects = problemSlugKeys.flatMap((key) => {
    const [categoryId] = key.split(".") as [
      (typeof publicCategoryIds)[number],
      string,
    ];
    return TRANSLATED.map((locale) => {
      const localizedProblem = problemSlugs[key][locale];
      return {
        source: `/${locale}/:segment(paslaugos|${SERVICES_SEGMENT[locale]})/${categorySlugs[categoryId].lt}/${localizedProblem}`,
        destination: `/${locale}/${SERVICES_SEGMENT[locale]}/${categorySlugs[categoryId][locale]}/${localizedProblem}`,
        permanent: true,
      };
    });
  });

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

  return [
    ...hubRedirects,
    ...categoryRedirects,
    ...problemRedirects,
    ...mixedCategoryRedirects,
    ...segmentRedirects,
  ];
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
