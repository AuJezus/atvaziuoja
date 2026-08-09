"use client";

import type { CSSProperties } from "react";
import { BellRing, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { HeroVisual } from "@/components/home/hero-visual";
import { HeroRequestForm } from "@/components/home/hero-request-form";
import { InteractiveTitle } from "@/components/home/interactive-title";

/** CSS entrance delay — starts with the stylesheet, not with hydration. */
function riseDelay(seconds: number) {
  return { "--rise-delay": `${seconds}s` } as CSSProperties;
}

export function HomeHero() {
  const t = useTranslations("home.hero");

  const reassurances = [
    { icon: Clock3, label: t("reassuranceSpeed") },
    { icon: BellRing, label: t("reassuranceConfirm") },
    { icon: ShieldCheck, label: t("reassuranceCancel") },
  ];

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 atmosphere" />
      <div className="animate-drift pointer-events-none absolute -right-32 -top-2 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,var(--lime),transparent_72%)] opacity-25" />
      <div className="animate-drift-slow pointer-events-none absolute -left-28 -bottom-12 h-88 w-88 rounded-full bg-[radial-gradient(closest-side,var(--pine),transparent_72%)] opacity-20" />

      <section className="relative z-10 mx-auto flex max-w-6xl flex-col justify-center px-4 pb-14 pt-8 sm:px-6 lg:min-h-[calc(100svh-5rem)] lg:px-10 lg:pb-16 lg:pt-6">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-14">
          <div className="max-w-xl">
            <div
              className="rise-in mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/80 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--pine)] shadow-sm"
              style={riseDelay(0.02)}
            >
              <MapPin className="size-3.5" strokeWidth={2} />
              {t("badge")}
            </div>

            <InteractiveTitle
              line1={t("titleLine1")}
              line2={t("titleLine2")}
              className="font-heading text-[2.6rem] font-semibold leading-[1.03] tracking-tight text-[var(--ink)] sm:text-6xl lg:text-[3.85rem]"
            />

            <p
              className="rise-in mt-5 max-w-md text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg"
              style={riseDelay(0.2)}
            >
              {t("lead")}
            </p>

            <div className="rise-in mt-7" style={riseDelay(0.28)}>
              <HeroRequestForm />
            </div>
          </div>

          <div className="grid gap-5">
            <div className="rise-in" style={riseDelay(0.16)}>
              <HeroVisual />
            </div>

            <ul
              className="rise-in grid grid-cols-3 gap-2 rounded-[26px] border border-white/80 bg-white/70 p-4 ring-1 ring-[var(--line)]/60 backdrop-blur-sm sm:gap-4 sm:p-5"
              style={riseDelay(0.34)}
            >
              {reassurances.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex flex-col items-center gap-2 text-balance text-center text-xs leading-snug text-[var(--ink-muted)] sm:text-sm"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--pine-soft)]">
                    <Icon className="size-4.5 text-[var(--pine)]" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
