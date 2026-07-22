"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { usePathname, useRouter } from "@/i18n/navigation";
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
  const [, startTransition] = useTransition();

  function onChange(next: string) {
    startTransition(() => {
      router.replace(pathname, { locale: next as Locale });
    });
  }

  return (
    <Select value={locale} onValueChange={onChange}>
      <SelectTrigger
        aria-label={t("label")}
        className="rounded-full border-[var(--line)] bg-white/60 backdrop-blur"
      >
        <Globe className="size-4 text-[var(--ink-muted)]" />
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
