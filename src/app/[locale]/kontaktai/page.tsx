import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { createPageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.kontaktai" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/kontaktai",
  });
}

export default async function KontaktaiPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "contacts" });

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <p className="mt-4 text-[var(--ink-muted)]">{t("lead")}</p>
          <ul className="mt-6 space-y-2 text-[var(--ink)]">
            <li>
              {t("emailLabel")}{" "}
              <a className="underline" href="mailto:labas@atvaziuoja.lt">
                labas@atvaziuoja.lt
              </a>
            </li>
            <li>{t("cityLabel")}</li>
          </ul>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
