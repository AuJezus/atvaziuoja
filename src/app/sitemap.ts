import type { MetadataRoute } from "next";
import { routing, type Locale } from "@/i18n/routing";
import { categorySlug, publicCategoryIds } from "@/config/category-slugs";
import { absoluteUrl, HREFLANG, localePath, type Href } from "@/lib/seo";

type PathEntry = {
  href: (locale: Locale) => Href;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
};

const paths: PathEntry[] = [
  { href: () => "/", changeFrequency: "weekly", priority: 1 },
  { href: () => "/uzklausa", changeFrequency: "monthly", priority: 0.9 },
  { href: () => "/kaip-veikia", changeFrequency: "monthly", priority: 0.7 },
  { href: () => "/kontaktai", changeFrequency: "yearly", priority: 0.4 },
  { href: () => "/privatumas", changeFrequency: "yearly", priority: 0.2 },
  { href: () => "/salygos", changeFrequency: "yearly", priority: 0.2 },
  ...publicCategoryIds.map((id) => ({
    href: (locale: Locale): Href => ({
      pathname: "/paslaugos/[category]" as const,
      params: { category: categorySlug(id, locale) },
    }),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  })),
];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.flatMap((entry) => {
    const languages = {
      ...Object.fromEntries(
        routing.locales.map((locale) => [
          HREFLANG[locale],
          absoluteUrl(localePath(locale, entry.href(locale))),
        ]),
      ),
      "x-default": absoluteUrl(
        localePath(
          routing.defaultLocale,
          entry.href(routing.defaultLocale),
        ),
      ),
    };

    return routing.locales.map((locale) => ({
      url: absoluteUrl(localePath(locale, entry.href(locale))),
      changeFrequency: entry.changeFrequency,
      priority:
        locale === routing.defaultLocale ? entry.priority : entry.priority * 0.9,
      alternates: { languages },
    }));
  });
}
