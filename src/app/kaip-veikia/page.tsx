import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { Button } from "@/components/ui/button";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Kaip veikia",
  description:
    "Sužinokite, kaip Atvažiuoja.lt priima jūsų užklausą, suranda tinkamą namų meistrą Vilniuje ir patvirtina vizitą.",
  path: "/kaip-veikia",
});

export default function KaipVeikiaPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Kaip veikia
          </h1>
          <ol className="mt-8 space-y-6 text-[var(--ink-muted)]">
            <li>
              <strong className="text-[var(--ink)]">1. Pateikiate užklausą</strong>
              <p className="mt-1">
                Pasirenkate paslaugą, problemą, adresą Vilniuje ir pageidaujamą
                laiką.
              </p>
            </li>
            <li>
              <strong className="text-[var(--ink)]">2. Mes ieškome meistro</strong>
              <p className="mt-1">
                Patikriname užklausą ir surandame tinkamą specialistą. Jums nieko
                rinktis nereikia.
              </p>
            </li>
            <li>
              <strong className="text-[var(--ink)]">3. Gaunate patvirtinimą</strong>
              <p className="mt-1">
                SMS ir el. paštu pranešame, kuris meistras ir kada atvyks. Bet
                kada galite atšaukti užklausą statuso puslapyje.
              </p>
            </li>
          </ol>
          <Button asChild className="mt-10 rounded-full">
            <Link href="/uzklausa">Kviesti meistrą</Link>
          </Button>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
