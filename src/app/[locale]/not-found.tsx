import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { SITE_NAME } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("notFound");

  return {
    title: { absolute: `${t("title")} | ${SITE_NAME}` },
    description: t("text"),
    // Layout sets `index, follow`; without this override it would apply to 404s.
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: { index: false, follow: false, noimageindex: true },
    },
    // Without these the layout's home canonical/hreflang/OG attach to 404s.
    alternates: {
      canonical: undefined,
      languages: {},
    },
    openGraph: null,
    twitter: null,
  };
}

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 py-20 text-center">
      <h1 className="font-heading text-3xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-[var(--ink-muted)]">{t("text")}</p>
      <Button asChild className="mt-6 rounded-full">
        <Link href="/">{t("cta")}</Link>
      </Button>
    </div>
  );
}
