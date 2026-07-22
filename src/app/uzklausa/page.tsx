import type { Metadata } from "next";
import { RequestWizard } from "@/components/wizard/request-wizard";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { createPageMetadata } from "@/lib/seo";

type Props = {
  searchParams: Promise<{ category?: string }>;
};

export const metadata: Metadata = createPageMetadata({
  title: "Kviesti meistrą Vilniuje",
  description:
    "Pasirinkite specialistą, aprašykite problemą ir pateikite užklausą namų ar sodo meistrui Vilniuje.",
  path: "/uzklausa",
});

export default async function UzklausaPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-10">
        <PageEnter>
          <RequestWizard initialCategory={params.category} />
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
