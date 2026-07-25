import type { CSSProperties } from "react";
import { BellRing, MapPin, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { categories } from "@/config/catalog";
import { Button } from "@/components/ui/button";
import { HeroVisual } from "@/components/home/hero-visual";
import { InteractiveTitle } from "@/components/home/interactive-title";

const featured = categories.filter((c) => c.id !== "nezinau");

/** CSS entrance delay — starts with the stylesheet, not with hydration. */
function riseDelay(seconds: number) {
  return { "--rise-delay": `${seconds}s` } as CSSProperties;
}

export function HomeHero() {
  const t = useTranslations("home.hero");
  const tCatalog = useTranslations("catalog");

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 atmosphere" />
      {/* Soft glow blobs: radial gradients + CSS drift — same look as
          blur-3xl but ~free to rasterize (blur filters delayed first paint
          by over a second on mobile). */}
      <div className="animate-drift pointer-events-none absolute -right-32 -top-2 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,var(--lime),transparent_72%)] opacity-25" />
      <div className="animate-drift-slow pointer-events-none absolute -left-28 -bottom-12 h-88 w-88 rounded-full bg-[radial-gradient(closest-side,var(--pine),transparent_72%)] opacity-20" />

      <section className="relative z-10 mx-auto flex min-h-[calc(100svh-5rem)] max-w-6xl flex-col justify-center px-4 pb-16 pt-8 sm:px-6 lg:px-10">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(420px,1.08fr)] lg:gap-14">
          <div className="max-w-2xl">
            <div
              className="rise-in mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--elevated)]/80 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--pine)] shadow-sm"
              style={riseDelay(0.02)}
            >
              <MapPin className="size-3.5" strokeWidth={2} />
              {t("badge")}
            </div>

            <InteractiveTitle
              line1={t("titleLine1")}
              line2={t("titleLine2")}
              className="font-heading text-4xl font-semibold leading-[1.08] tracking-tight text-[var(--ink)] sm:text-5xl lg:text-6xl"
            />

            <p
              className="rise-in mt-5 max-w-xl text-lg leading-relaxed text-[var(--ink-muted)] sm:text-xl"
              style={riseDelay(0.22)}
            >
              {t("lead")}
            </p>

            <div
              className="rise-in mt-8 flex flex-wrap items-center gap-3"
              style={riseDelay(0.3)}
            >
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full px-7 text-base shadow-[0_12px_28px_-14px_rgba(92,61,138,0.75)] transition-transform duration-200 motion-safe:hover:-translate-y-px motion-safe:hover:scale-[1.04] motion-safe:active:scale-[0.97]"
              >
                <Link href="/uzklausa">{t("ctaPrimary")}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-11 rounded-full bg-[var(--elevated)]/70 px-7 text-base transition-transform duration-200 motion-safe:hover:-translate-y-px"
              >
                <Link href="/kaip-veikia">{t("ctaSecondary")}</Link>
              </Button>
            </div>

            <div
              className="rise-in mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--ink-muted)] sm:text-sm"
              style={riseDelay(0.38)}
            >
              <span className="inline-flex items-center gap-1.5">
                <BellRing className="size-4 text-[var(--pine)]" />
                {t("reassuranceConfirm")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-[var(--pine)]" />
                {t("reassuranceCancel")}
              </span>
            </div>
          </div>

          <HeroVisual />
        </div>

        <div className="rise-in mt-14" style={riseDelay(0.38)}>
          <p className="mb-3 text-sm font-medium text-[var(--ink-muted)]">
            {t("popular")}
          </p>
          <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-2 px-0.5 py-2">
              {featured.map((category, index) => (
                <div
                  key={category.id}
                  className="rise-in shrink-0"
                  style={riseDelay(0.43 + index * 0.055)}
                >
                  <Link
                    href={`/uzklausa?category=${category.id}`}
                    className="inline-block rounded-full border border-[var(--line)] bg-[var(--elevated)]/80 px-4 py-2 text-sm font-medium text-[var(--ink)] transition hover:border-[var(--pine)] hover:bg-[var(--pine-soft)] motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.98]"
                  >
                    {tCatalog(`categories.${category.id}.label`)}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
