// Type-only: next.config.ts imports this and cannot resolve "@/" at runtime.
import type { Locale } from "@/i18n/routing";
import type { CategoryId } from "@/config/catalog";

export type PublicCategoryId = Exclude<CategoryId, "nezinau">;

export const categorySlugs: Record<PublicCategoryId, Record<Locale, string>> = {
  santechnikas: { lt: "santechnikas", en: "plumber", ru: "сантехник" },
  elektrikas: { lt: "elektrikas", en: "electrician", ru: "электрик" },
  baldininkas: {
    lt: "baldininkas",
    en: "furniture-assembly",
    ru: "сборка-мебели",
  },
  dazytojas: { lt: "dazytojas", en: "painter", ru: "маляр" },
  meistras: { lt: "meistras", en: "handyman", ru: "мастер-на-час" },
  valymas: { lt: "valymas", en: "cleaning", ru: "уборка" },
  sodas: { lt: "sodas", en: "garden-services", ru: "садовые-работы" },
};

export const publicCategoryIds = Object.keys(
  categorySlugs,
) as PublicCategoryId[];

export function categorySlug(id: string, locale: Locale): string {
  return categorySlugs[id as PublicCategoryId]?.[locale] ?? id;
}

export function categoryFromSlug(
  slug: string,
  locale: Locale,
): PublicCategoryId | null {
  const decoded = safeDecode(slug);
  return (
    publicCategoryIds.find((id) => categorySlugs[id][locale] === decoded) ?? null
  );
}

export function localeForCategorySlug(
  slug: string,
): { id: PublicCategoryId; locale: Locale } | null {
  const decoded = safeDecode(slug);
  for (const id of publicCategoryIds) {
    for (const [locale, value] of Object.entries(categorySlugs[id])) {
      if (value === decoded) return { id, locale: locale as Locale };
    }
  }
  return null;
}

function safeDecode(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}
