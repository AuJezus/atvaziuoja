import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  CircleX,
  PhoneOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const benefits = [
  {
    Icon: PhoneOff,
    title: "Nereikia skambinėti",
    description:
      "Vienoje užklausoje pateikite problemą, vietą ir pageidaujamą laiką.",
  },
  {
    Icon: BellRing,
    title: "Aiški eiga",
    description:
      "Būseną matysite savo nuorodoje, o patvirtinimą gausite SMS ir el. paštu.",
  },
  {
    Icon: CircleX,
    title: "Jūs valdote užklausą",
    description:
      "Jei planai pasikeistų, užklausą galėsite atšaukti būsenos puslapyje.",
  },
] as const;

export function ConversionSection() {
  return (
    <section className="bg-[var(--background)] px-4 py-20 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--pine)]">
              Mažiau rūpesčių
            </p>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              Pagalba namams be skambučių maratono
            </h2>
            <p className="mt-4 leading-relaxed text-[var(--ink-muted)]">
              Jūs aprašote situaciją. Mes pasirūpiname paieška ir aiškiai
              pranešame apie kitą žingsnį.
            </p>
          </div>

          <div className="grid gap-3">
            {benefits.map(({ Icon, title, description }) => (
              <article
                key={title}
                className="flex gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)]">
                  <Icon className="size-5" strokeWidth={1.9} />
                </span>
                <div>
                  <h3 className="font-semibold text-[var(--ink)]">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="relative mt-16 overflow-hidden rounded-[32px] bg-[var(--ink)] px-6 py-9 text-white shadow-[0_28px_70px_-40px_rgba(36,21,54,0.8)] sm:px-10 sm:py-11">
          <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full bg-[var(--pine)]/55 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 right-24 size-40 rounded-full bg-[#d4a8ff]/15 blur-2xl" />
          <div className="relative flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <p className="text-sm font-semibold text-[#d9b8f5]">
                Reikia meistro Vilniuje?
              </p>
              <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                Aprašykite problemą. Toliau – mūsų darbas.
              </h2>
            </div>
            <Button
              asChild
              size="lg"
              className="h-11 shrink-0 rounded-full bg-white px-6 text-[var(--ink)] hover:bg-white/90"
            >
              <Link href="/uzklausa">
                Pateikti užklausą
                <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
