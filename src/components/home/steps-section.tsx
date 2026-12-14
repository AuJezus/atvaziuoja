import { useTranslations } from "next-intl";
import { Reveal } from "@/components/layout/reveal";

const stepKeys = ["step1", "step2", "step3"] as const;

export function StepsSection() {
  const t = useTranslations("home.steps");

  return (
    <section className="bg-[var(--background)] px-4 py-20 sm:px-6 lg:px-10 lg:py-24">
      <div className="mx-auto max-w-6xl">
        <Reveal className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--pine)]">
            {t("kicker")}
          </p>
          <h2 className="mt-3 font-heading text-4xl font-extrabold leading-none tracking-[-0.02em] text-[var(--ink)] sm:text-6xl">
            {t("title")}
          </h2>
          <p className="mt-4 text-lg text-[var(--ink-muted)]">{t("lead")}</p>
        </Reveal>
        <ol className="mt-12 grid border-t-2 border-[var(--ink)] sm:grid-cols-3">
          {stepKeys.map((key, index) => (
            <li
              key={key}
              className="border-b border-[var(--line)] py-7 sm:border-b-0 sm:pr-8"
            >
              <Reveal delay={0.06 + index * 0.08}>
                <span
                  aria-hidden
                  className="font-heading text-7xl font-extrabold leading-none text-[var(--hivis)]"
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 text-xl font-bold text-[var(--ink)]">
                  {t(`${key}Title`)}
                </h3>
                <p className="mt-2 leading-relaxed text-[var(--ink-muted)]">
                  {t(`${key}Text`)}
                </p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
