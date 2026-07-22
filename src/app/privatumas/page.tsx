import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PageEnter } from "@/components/layout/page-enter";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Privatumo politika",
  description:
    "Kaip Atvažiuoja.lt tvarko užklausoms pateiktus asmens ir kontaktinius duomenis.",
  path: "/privatumas",
});

export default function PrivatumasPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <PageEnter>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Privatumo politika
          </h1>
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-[var(--ink-muted)]">
            <p>
              Atvažiuoja.lt tvarko jūsų pateiktus kontaktus ir užklausos duomenis
              tik tam, kad galėtume surasti meistrą ir susisiekti dėl vizito.
            </p>
            <p>
              Duomenys: vardas, telefonas, el. paštas, adresas, problemos
              aprašymas. Saugome tiek, kiek reikia paslaugai suteikti.
            </p>
            <p>
              Dėl duomenų ištrynimo rašykite{" "}
              <a className="underline" href="mailto:labas@atvaziuoja.lt">
                labas@atvaziuoja.lt
              </a>
              .
            </p>
          </div>
        </PageEnter>
      </main>
      <SiteFooter />
    </div>
  );
}
