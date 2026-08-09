import { categorySlug } from "@/config/category-slugs";
import { problemSlug } from "@/config/problem-slugs";
import type { Locale } from "@/i18n/routing";

export function categoryHref(id: string, locale: Locale) {
  return {
    pathname: "/paslaugos/[category]" as const,
    params: { category: categorySlug(id, locale) },
  };
}

export function problemHref(
  categoryId: string,
  problemId: string,
  locale: Locale,
) {
  return {
    pathname: "/paslaugos/[category]/[problem]" as const,
    params: {
      category: categorySlug(categoryId, locale),
      problem: problemSlug(categoryId, problemId, locale),
    },
  };
}
