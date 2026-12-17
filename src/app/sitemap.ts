import { statSync } from "node:fs";
import { join } from "node:path";
import type { MetadataRoute } from "next";
import { routing, type Locale } from "@/i18n/routing";
import { publicProblems } from "@/config/catalog";
import { categorySlug, publicCategoryIds } from "@/config/category-slugs";
import { problemSlug } from "@/config/problem-slugs";
import { absoluteUrl, HREFLANG, localePath, type Href } from "@/lib/seo";

type PathEntry = {
  href: (locale: Locale) => Href;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
};

const paths: PathEntry[] = [
  { href: () => "/", changeFrequency: "weekly", priority: 1 },
  { href: () => "/paslaugos", changeFrequency: "weekly", priority: 0.85 },
  { href: () => "/kainos", changeFrequency: "monthly", priority: 0.8 },
  { href: () => "/kaip-veikia", changeFrequency: "monthly", priority: 0.7 },
  { href: () => "/meistrams", changeFrequency: "monthly", priority: 0.6 },
  { href: () => "/uzsienieciams", changeFrequency: "monthly", priority: 0.7 },
  { href: () => "/partneriams", changeFrequency: "monthly", priority: 0.6 },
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
  ...publicCategoryIds.flatMap((categoryId) =>
    publicProblems(categoryId).map((problem) => ({
      href: (locale: Locale): Href => ({
        pathname: "/paslaugos/[category]/[problem]" as const,
        params: {
          category: categorySlug(categoryId, locale),
          problem: problemSlug(categoryId, problem.id, locale),
        },
      }),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ),
];

function contentStamp(): Date {
  try {
    return statSync(join(process.cwd(), "messages/lt.json")).mtime;
  } catch {
    return new Date();
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = contentStamp();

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
      lastModified,
      changeFrequency: entry.changeFrequency,
      priority:
        locale === routing.defaultLocale ? entry.priority : entry.priority * 0.9,
      alternates: { languages },
    }));
  });
}
