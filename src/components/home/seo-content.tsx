import Link from "next/link";
import {
  Armchair,
  ArrowUpRight,
  Hammer,
  PaintRoller,
  PlugZap,
  ShowerHead,
  Sparkles,
  Trees,
  type LucideIcon,
} from "lucide-react";
import { categories } from "@/config/catalog";

const serviceIcons: Record<string, LucideIcon> = {
  santechnikas: ShowerHead,
  elektrikas: PlugZap,
  baldininkas: Armchair,
  dazytojas: PaintRoller,
  meistras: Hammer,
  valymas: Sparkles,
  sodas: Trees,
};

export const homeFaqs = [
  {
    question: "Kaip Atvažiuoja.lt suranda meistrą?",
    answer:
      "Pateikite problemą, adresą ir pageidaujamą laiką. Patikrinsime užklausą, surasime tinkamą specialistą Vilniuje ir SMS bei el. paštu pranešime, kas ir kada atvyks.",
  },
  {
    question: "Ką daryti, jei nežinau, kokio specialisto reikia?",
    answer:
      "Užklausoje pasirinkite „Nežinau / kita“ ir trumpai aprašykite problemą. Pagal aprašymą nustatysime, kokio meistro reikia.",
  },
  {
    question: "Kokias Vilniaus vietas aptarnaujate?",
    answer:
      "MVP etape aptarnaujame Vilniaus miestą. Tikslų adresą ir galimą atvykimo laiką patvirtinsime radę meistrą.",
  },
  {
    question: "Ar galiu atšaukti užklausą?",
    answer:
      "Taip. Užklausą galite atšaukti jos būsenos puslapyje, kurio nuorodą gausite SMS ir el. paštu.",
  },
] as const;

export function SeoContent() {
  const services = categories.filter((category) => category.id !== "nezinau");

  return (
    <>
      <section className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-5xl">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--pine)]">
              Pagalba kiekvienam namų kampui
            </p>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              Namų ir sodo meistrai Vilniuje
            </h2>
            <p className="mt-3 leading-relaxed text-[var(--ink-muted)]">
              Nuo skubaus vandens nuotėkio iki baldų surinkimo ar sodo
              priežiūros – pasirinkite paslaugą ir pateikite užklausą internetu.
            </p>
          </div>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => {
              const Icon = serviceIcons[service.id] ?? Hammer;

              return (
                <Link
                  key={service.id}
                  href={`/paslaugos/${service.id}`}
                  className="group rounded-3xl border border-[var(--line)] bg-white/70 p-5 transition duration-300 hover:-translate-y-1 hover:border-[var(--pine)]/35 hover:shadow-[0_20px_50px_-36px_rgba(65,36,92,0.65)]"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid size-11 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)] transition group-hover:scale-105">
                      <Icon className="size-5" strokeWidth={1.9} />
                    </span>
                    <ArrowUpRight className="size-5 text-[var(--ink-muted)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--pine)]" />
                  </div>
                  <h3 className="mt-5 font-semibold text-[var(--ink)]">
                    {service.label} Vilniuje
                  </h3>
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">
                    {service.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--line)] bg-[var(--background)] px-4 py-20 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            Dažniausi klausimai
          </h2>
          <div className="mt-7 divide-y divide-[var(--line)]">
            {homeFaqs.map((faq) => (
              <details key={faq.question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[var(--ink)]">
                  {faq.question}
                  <span
                    aria-hidden
                    className="text-xl text-[var(--pine)] transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-[var(--ink-muted)]">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
