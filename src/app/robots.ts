import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { localePath, SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const wizardPaths = routing.locales.map((locale) =>
    localePath(locale, "/uzklausa"),
  );
  const statusPrefixes = routing.locales.map((locale) =>
    localePath(locale, {
      pathname: "/uzklausa/[code]",
      params: { code: "*" },
    }).replace(/\*$/, ""),
  );

  return {
    rules: {
      userAgent: "*",
      allow: ["/"],
      // Wizard is a conversion UI (noindex); status codes are private.
      disallow: ["/admin", "/paskyra", "/d/", "/p/", "/k/", ...wizardPaths, ...statusPrefixes],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
