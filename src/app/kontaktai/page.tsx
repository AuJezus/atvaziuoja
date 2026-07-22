import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Kontaktai",
  description:
    "Susisiekite su Atvažiuoja.lt dėl namų ir sodo meistrų užklausų Vilniuje.",
  path: "/kontaktai",
});

export default function KontaktaiPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Kontaktai
          </h1>
          <p className="mt-4 text-[var(--ink-muted)]">
            Klausimams apie užklausą — atsakome darbo metu.
          </p>
          <ul className="mt-6 space-y-2 text-[var(--ink)]">
            <li>
              El. paštas:{" "}
              <a className="underline" href="mailto:labas@atvaziuoja.lt">
                labas@atvaziuoja.lt
              </a>
            </li>
            <li>Miestas: Vilnius</li>
          </ul>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
