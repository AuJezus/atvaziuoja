import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { categories } from "@/config/catalog";
import { absoluteUrl, HREFLANG, localePath } from "@/lib/seo";

type PathEntry = {
  path: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
};

const paths: PathEntry[] = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/uzklausa", changeFrequency: "monthly", priority: 0.9 },
  { path: "/kaip-veikia", changeFrequency: "monthly", priority: 0.7 },
  { path: "/kontaktai", changeFrequency: "yearly", priority: 0.4 },
  { path: "/privatumas", changeFrequency: "yearly", priority: 0.2 },
  { path: "/salygos", changeFrequency: "yearly", priority: 0.2 },
  ...categories
    .filter((category) => category.id !== "nezinau")
    .map((category) => ({
      path: `/paslaugos/${category.id}`,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.flatMap((entry) => {
    const languages = Object.fromEntries(
      routing.locales.map((locale) => [
        HREFLANG[locale],
        absoluteUrl(localePath(locale, entry.path)),
      ]),
    );

    return routing.locales.map((locale) => ({
      url: absoluteUrl(localePath(locale, entry.path)),
      changeFrequency: entry.changeFrequency,
      priority: locale === routing.defaultLocale ? entry.priority : entry.priority * 0.9,
      alternates: { languages },
    }));
  });
}
