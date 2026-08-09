import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { RequestWizard } from "@/components/wizard/request-wizard";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { createPageMetadata } from "@/lib/seo";
import { loadWizardDraft } from "@/lib/load-wizard-draft";

type Props = {
  params: Promise<{ locale: Locale }>;
  searchParams: Promise<{
    category?: string;
    email?: string;
    draft?: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta.uzklausa" });

  return createPageMetadata({
    locale,
    title: t("title"),
    description: t("description"),
    path: "/uzklausa",
  });
}

export default async function UzklausaPage({ params, searchParams }: Props) {
  const [{ locale }, search] = await Promise.all([params, searchParams]);
  setRequestLocale(locale);

  const initialDraft = await loadWizardDraft(search.draft);

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
        <PageEnter>
          <NextIntlClientProvider messages={await getMessages()}>
            <RequestWizard
              initialCategory={search.category}
              initialEmail={search.email}
              initialDraft={initialDraft}
            />
          </NextIntlClientProvider>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
