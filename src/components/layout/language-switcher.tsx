"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { Globe } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { usePathname, useRouter } from "@/i18n/navigation";
import { categorySlug, localeForCategorySlug } from "@/config/category-slugs";
import {
  localeForProblemSlug,
  problemSlug,
} from "@/config/problem-slugs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const localeNames: Record<Locale, string> = {
  lt: "Lietuvių",
  en: "English",
  ru: "Русский",
};

export function LanguageSwitcher() {
  const t = useTranslations("languageSwitcher");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams();
  const [, startTransition] = useTransition();

  function onChange(next: string) {
    const target = next as Locale;
    const nextParams = { ...params };
    let categoryId: string | null = null;

    // Remap category + problem slugs for the target locale.
    if (typeof nextParams.category === "string") {
      const match = localeForCategorySlug(nextParams.category);
      if (match) {
        categoryId = match.id;
        nextParams.category = categorySlug(match.id, target);
      }
    }
    if (typeof nextParams.problem === "string") {
      const match = localeForProblemSlug(nextParams.problem, categoryId);
      if (match) {
        nextParams.problem = problemSlug(
          match.categoryId,
          match.problemId,
          target,
        );
      }
    }

    startTransition(() => {
      router.replace(
        // @ts-expect-error -- pathname and params always match the current route
        { pathname, params: nextParams },
        { locale: target },
      );
    });
  }

  return (
    <Select value={locale} onValueChange={onChange}>
      <SelectTrigger
        aria-label={t("label")}
        className="rounded-lg border-[var(--night-line)] bg-transparent text-white data-[size=default]:h-10 [&_svg]:text-[var(--night-muted)]"
      >
        <Globe className="hidden size-4 sm:block" />
        <SelectValue>{locale.toUpperCase()}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end">
        {routing.locales.map((item) => (
          <SelectItem key={item} value={item}>
            {localeNames[item]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
