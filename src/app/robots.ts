import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/uzklausa"],
      disallow: [
        "/admin",
        "/uzklausa/",
        "/en/uzklausa/",
        "/ru/uzklausa/",
        "/en/admin",
        "/ru/admin",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
