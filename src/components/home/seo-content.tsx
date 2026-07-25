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
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { categories } from "@/config/catalog";
import { Reveal } from "@/components/layout/reveal";

const serviceIcons: Record<string, LucideIcon> = {
  santechnikas: ShowerHead,
  elektrikas: PlugZap,
  baldininkas: Armchair,
  dazytojas: PaintRoller,
  meistras: Hammer,
  valymas: Sparkles,
  sodas: Trees,
};

export function SeoContent() {
  const t = useTranslations("home");
  const tCatalog = useTranslations("catalog");
  const tNames = useTranslations("serviceNames");
  const services = categories.filter((category) => category.id !== "nezinau");
  const faqKeys = ["1", "2", "3", "4"] as const;

  return (
    <>
      <section className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-5xl">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--pine)]">
              {t("services.kicker")}
            </p>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              {t("services.title")}
            </h2>
            <p className="mt-3 leading-relaxed text-[var(--ink-muted)]">
              {t("services.lead")}
            </p>
          </Reveal>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => {
              const Icon = serviceIcons[service.id] ?? Hammer;

              return (
                <Reveal
                  key={service.id}
                  delay={(index % 3) * 0.08}
                  className="h-full"
                >
                  <Link
                    href={`/paslaugos/${service.id}`}
                    className="group block h-full rounded-3xl border border-[var(--line)] bg-[var(--elevated)]/70 p-5 transition duration-300 hover:-translate-y-1 hover:border-[var(--pine)]/35 hover:shadow-[0_20px_50px_-36px_rgba(65,36,92,0.65)]"
                  >
                    <div className="flex items-start justify-between">
                      <span className="grid size-11 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)] transition group-hover:scale-105">
                        <Icon className="size-5" strokeWidth={1.9} />
                      </span>
                      <ArrowUpRight className="size-5 text-[var(--ink-muted)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--pine)]" />
                    </div>
                    <h3 className="mt-5 font-semibold text-[var(--ink)]">
                      {tNames(service.id)}
                    </h3>
                    <p className="mt-1 text-sm text-[var(--ink-muted)]">
                      {tCatalog(`categories.${service.id}.description`)}
                    </p>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--line)] bg-[var(--background)] px-4 py-20 sm:px-6 lg:px-10">
        <Reveal className="mx-auto max-w-3xl">
          <h2 className="font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            {t("faq.title")}
          </h2>
          <div className="mt-7 divide-y divide-[var(--line)]">
            {faqKeys.map((n) => (
              <details key={n} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-[var(--ink)]">
                  {t(`faq.q${n}`)}
                  <span
                    aria-hidden
                    className="text-xl text-[var(--pine)] transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl leading-relaxed text-[var(--ink-muted)]">
                  {t(`faq.a${n}`)}
                </p>
              </details>
            ))}
          </div>
        </Reveal>
      </section>
    </>
  );
}
