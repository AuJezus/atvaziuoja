import {
  FileText,
  MessageSquareCheck,
  SearchCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Reveal } from "@/components/layout/reveal";

const stepDefs = [
  { n: "01", Icon: FileText, key: "step1" },
  { n: "02", Icon: SearchCheck, key: "step2" },
  { n: "03", Icon: MessageSquareCheck, key: "step3" },
] as const;

export function StepsSection() {
  const t = useTranslations("home.steps");

  return (
    <section className="relative overflow-hidden border-t border-[var(--line)] bg-[var(--surface)] px-4 py-20 sm:px-6 lg:px-10">
      <div className="pointer-events-none absolute left-1/2 top-4 size-112 -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--pine-soft),transparent_72%)] opacity-70" />
      <div className="mx-auto max-w-5xl">
        <Reveal className="relative mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--pine)]">
            {t("kicker")}
          </p>
          <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mt-3 text-[var(--ink-muted)]">{t("lead")}</p>
        </Reveal>
        <ol className="relative mt-10 grid gap-4 sm:grid-cols-3">
          {stepDefs.map((item, index) => (
            <li key={item.n}>
              <Reveal delay={0.08 + index * 0.09} className="h-full">
                <div className="relative h-full rounded-3xl border border-[var(--line)] bg-[var(--elevated)]/85 p-6 shadow-[0_20px_50px_-36px_rgba(65,36,92,0.55)] transition-transform duration-300 motion-safe:hover:-translate-y-1">
                  <div className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)]">
                      <item.Icon className="size-5" strokeWidth={1.9} />
                    </span>
                    <span className="font-heading text-sm font-semibold text-[var(--lime-ink)]">
                      {item.n}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-semibold text-[var(--ink)]">
                    {t(`${item.key}Title`)}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {t(`${item.key}Text`)}
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
