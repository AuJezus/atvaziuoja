import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { Button } from "@/components/ui/button";
import { createPageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.kaipVeikia" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/kaip-veikia",
  });
}

export default async function KaipVeikiaPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "howItWorks" });

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <ol className="mt-8 space-y-6 text-[var(--ink-muted)]">
            <li>
              <strong className="text-[var(--ink)]">{t("step1Title")}</strong>
              <p className="mt-1">{t("step1Text")}</p>
            </li>
            <li>
              <strong className="text-[var(--ink)]">{t("step2Title")}</strong>
              <p className="mt-1">{t("step2Text")}</p>
            </li>
            <li>
              <strong className="text-[var(--ink)]">{t("step3Title")}</strong>
              <p className="mt-1">{t("step3Text")}</p>
            </li>
          </ol>
          <Button asChild className="mt-10 rounded-full">
            <Link href="/uzklausa">{t("cta")}</Link>
          </Button>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
