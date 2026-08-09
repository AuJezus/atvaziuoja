"use client";

import { useLocale, useTranslations } from "next-intl";
import { intlLocale, type BandLabels } from "@/lib/estimates";

export function useBandLabels(): BandLabels {
  const locale = useLocale();
  const t = useTranslations("bands");
  return {
    locale: intlLocale(locale),
    from: t("from"),
    hoursShort: t("hoursShort"),
    daysShort: t("daysShort"),
  };
}
