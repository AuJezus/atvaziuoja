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

/**
 * Next redirect `source` matching expects percent-encoded non-ASCII.
 * Leaving raw Cyrillic in `:segment(a|услуги)` groups fails to match → 404.
 */
function enc(segment: string) {
  return segment
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
}

type Redirect = {
  source: string;
  destination: string;
  permanent: boolean;
};

/** Permanent redirects for old Lithuanian EN/RU paths (next-intl only does 307). */
function legacyUrlRedirects(): Redirect[] {
  const redirects: Redirect[] = [];

  for (const locale of TRANSLATED) {
    const services = enc(SERVICES_SEGMENT[locale]);

    redirects.push({
      source: `/${locale}/paslaugos`,
      destination: `/${locale}/${services}`,
      permanent: true,
    });

    for (const id of publicCategoryIds) {
      const ltCat = enc(categorySlugs[id].lt);
      const locCat = enc(categorySlugs[id][locale]);

      // /{locale}/paslaugos/{ltCat} → localized
      redirects.push({
        source: `/${locale}/paslaugos/${ltCat}`,
        destination: `/${locale}/${services}/${locCat}`,
        permanent: true,
      });

      // /{locale}/{services}/{ltCat} → localized (mixed)
      if (ltCat !== locCat) {
        redirects.push({
          source: `/${locale}/${services}/${ltCat}`,
          destination: `/${locale}/${services}/${locCat}`,
          permanent: true,
        });
      }
    }

    for (const key of problemSlugKeys) {
      const [categoryId] = key.split(".") as [
        (typeof publicCategoryIds)[number],
        string,
      ];
      const ltCat = enc(categorySlugs[categoryId].lt);
      const locCat = enc(categorySlugs[categoryId][locale]);
      const ltProblem = enc(problemSlugs[key].lt);
      const locProblem = enc(problemSlugs[key][locale]);
      const dest = `/${locale}/${services}/${locCat}/${locProblem}`;

      // LT problem under LT category (paslaugos or localized services)
      redirects.push({
        source: `/${locale}/paslaugos/${ltCat}/${ltProblem}`,
        destination: dest,
        permanent: true,
      });
      redirects.push({
        source: `/${locale}/${services}/${ltCat}/${ltProblem}`,
        destination: dest,
        permanent: true,
      });

      // LT problem under already-localized category
      if (ltCat !== locCat) {
        redirects.push({
          source: `/${locale}/${services}/${locCat}/${ltProblem}`,
          destination: dest,
          permanent: true,
        });
        redirects.push({
          source: `/${locale}/paslaugos/${locCat}/${ltProblem}`,
          destination: dest,
          permanent: true,
        });
      }

      // Localized problem under LT category
      if (ltProblem !== locProblem) {
        redirects.push({
          source: `/${locale}/paslaugos/${ltCat}/${locProblem}`,
          destination: dest,
          permanent: true,
        });
        redirects.push({
          source: `/${locale}/${services}/${ltCat}/${locProblem}`,
          destination: dest,
          permanent: true,
        });
      }
    }
  }

  for (const [internal, localized] of Object.entries(routing.pathnames)) {
    if (typeof localized === "string" || internal.startsWith("/paslaugos"))
      continue;

    for (const locale of TRANSLATED) {
      const target = localized[locale];
      if (!target || target === internal) continue;
      const toPattern = (path: string) => path.replace(/\[(\w+)\]/g, ":$1");
      const encodePattern = (path: string) =>
        path
          .split("/")
          .map((part) =>
            part.startsWith(":") ? part : encodeURIComponent(part),
          )
          .join("/");

      redirects.push({
        source: `/${locale}${toPattern(internal)}`,
        destination: `/${locale}${encodePattern(toPattern(target))}`,
        permanent: true,
      });
    }
  }

  return redirects;
}

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // The fixer dashboard used to live at /darbastalis. Emails already sent
      // (welcome, sign-in links) point there, so every old path keeps working.
      {
        source: "/darbastalis/:path*",
        destination: "/paskyra/:path*",
        permanent: true,
      },
      ...legacyUrlRedirects(),
    ];
  },
  serverExternalPackages: ["@libsql/client"],
  experimental: {
    inlineCss: true,
    // A page seen in the last half minute reopens from the browser's memory;
    // every save (server action) still clears it, so nothing shown is stale.
    staleTimes: { dynamic: 30 },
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
