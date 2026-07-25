import {
  ArrowRight,
  BellRing,
  CircleX,
  PhoneOff,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/layout/reveal";

const benefitDefs = [
  { Icon: PhoneOff, key: "benefit1" },
  { Icon: BellRing, key: "benefit2" },
  { Icon: CircleX, key: "benefit3" },
] as const;

export function ConversionSection() {
  const t = useTranslations("home.conversion");

  return (
    <section className="bg-[var(--background)] px-4 py-20 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <Reveal>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--pine)]">
              {t("kicker")}
            </p>
            <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-[var(--ink)] sm:text-4xl">
              {t("title")}
            </h2>
            <p className="mt-4 leading-relaxed text-[var(--ink-muted)]">
              {t("lead")}
            </p>
          </Reveal>

          <div className="grid gap-3">
            {benefitDefs.map(({ Icon, key }, index) => (
              <Reveal key={key} delay={0.08 + index * 0.09}>
                <article className="flex gap-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--pine-soft)] text-[var(--pine)]">
                    <Icon className="size-5" strokeWidth={1.9} />
                  </span>
                  <div>
                    <h3 className="font-semibold text-[var(--ink)]">
                      {t(`${key}Title`)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {t(`${key}Text`)}
                    </p>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>

        <Reveal className="relative mt-16 overflow-hidden rounded-[32px] bg-[var(--brand-deep)] px-6 py-9 text-white shadow-[0_28px_70px_-40px_rgba(36,21,54,0.8)] sm:px-10 sm:py-11">
          <div className="pointer-events-none absolute -right-24 -top-32 size-88 rounded-full bg-[radial-gradient(closest-side,#5c3d8a,transparent_72%)] opacity-65" />
          <div className="pointer-events-none absolute -bottom-10 right-16 size-56 rounded-full bg-[radial-gradient(closest-side,#d4a8ff,transparent_72%)] opacity-20" />
          <div className="relative flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-xl">
              <p className="text-sm font-semibold text-[#d9b8f5]">
                {t("ctaKicker")}
              </p>
              <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                {t("ctaTitle")}
              </h2>
            </div>
            <Button
              asChild
              size="lg"
              className="h-11 shrink-0 rounded-full bg-white px-6 text-[var(--brand-deep)] hover:bg-white/90"
            >
              <Link href="/uzklausa">
                {t("ctaButton")}
                <ArrowRight className="ml-1 size-4" />
              </Link>
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
