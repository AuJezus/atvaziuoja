import { getTranslations } from "next-intl/server";
import { intlLocale, type BandLabels } from "@/lib/estimates";

export async function getBandLabels(locale: string): Promise<BandLabels> {
  const t = await getTranslations({ locale, namespace: "bands" });
  return {
    locale: intlLocale(locale),
    from: t("from"),
    hoursShort: t("hoursShort"),
    daysShort: t("daysShort"),
  };
}
