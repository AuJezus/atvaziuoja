"use client";

import { BellRing, MapPin, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { categories } from "@/config/catalog";
import { Button } from "@/components/ui/button";
import { HeroVisual } from "@/components/home/hero-visual";
import { InteractiveTitle } from "@/components/home/interactive-title";
import {
  chipItem,
  chipStagger,
  snappySpring,
  softSpring,
} from "@/lib/motion";

const featured = categories.filter((c) => c.id !== "nezinau");

export function HomeHero() {
  const reduce = useReducedMotion();
  const t = useTranslations("home.hero");
  const tCatalog = useTranslations("catalog");

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 atmosphere" />
      <motion.div
        className="pointer-events-none absolute -right-20 top-10 h-72 w-72 rounded-full bg-[var(--lime)]/20 blur-3xl"
        animate={
          reduce ? undefined : { x: [0, 18, -6, 0], y: [0, -22, -8, 0] }
        }
        transition={
          reduce
            ? undefined
            : {
                duration: 16,
                repeat: Infinity,
                ease: "easeInOut",
                times: [0, 0.4, 0.75, 1],
              }
        }
      />
      <motion.div
        className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-[var(--pine)]/15 blur-3xl"
        animate={
          reduce ? undefined : { x: [0, -14, 8, 0], y: [0, 18, 6, 0] }
        }
        transition={
          reduce
            ? undefined
            : {
                duration: 18,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.4,
                times: [0, 0.35, 0.7, 1],
              }
        }
      />

      <section className="relative z-10 mx-auto flex min-h-[calc(100svh-5rem)] max-w-6xl flex-col justify-center px-4 pb-16 pt-8 sm:px-6 lg:px-10">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.92fr)_minmax(420px,1.08fr)] lg:gap-14">
          <div className="max-w-2xl">
            <motion.div
              className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/65 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--pine)] shadow-sm backdrop-blur"
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...softSpring, delay: 0.02 }}
            >
              <MapPin className="size-3.5" strokeWidth={2} />
              {t("badge")}
            </motion.div>

            <InteractiveTitle
              line1={t("titleLine1")}
              line2={t("titleLine2")}
              className="font-heading text-4xl font-semibold leading-[1.08] tracking-tight text-[var(--ink)] sm:text-5xl lg:text-6xl"
            />

            <motion.p
              className="mt-5 max-w-xl text-lg leading-relaxed text-[var(--ink-muted)] sm:text-xl"
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...softSpring, delay: 0.22 }}
            >
              {t("lead")}
            </motion.p>

            <motion.div
              className="mt-8 flex flex-wrap items-center gap-3"
              initial={reduce ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...softSpring, delay: 0.3 }}
            >
              <motion.div
                whileHover={reduce ? undefined : { scale: 1.04, y: -1 }}
                whileTap={reduce ? undefined : { scale: 0.97 }}
                transition={snappySpring}
              >
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full px-7 text-base shadow-[0_12px_28px_-14px_rgba(92,61,138,0.75)]"
                >
                  <Link href="/uzklausa">{t("ctaPrimary")}</Link>
                </Button>
              </motion.div>
              <motion.div
                whileHover={reduce ? undefined : { y: -1 }}
                transition={snappySpring}
              >
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-11 rounded-full bg-white/55 px-7 text-base backdrop-blur"
                >
                  <Link href="/kaip-veikia">{t("ctaSecondary")}</Link>
                </Button>
              </motion.div>
            </motion.div>

            <motion.div
              className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--ink-muted)] sm:text-sm"
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...softSpring, delay: 0.38 }}
            >
              <span className="inline-flex items-center gap-1.5">
                <BellRing className="size-4 text-[var(--pine)]" />
                {t("reassuranceConfirm")}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-[var(--pine)]" />
                {t("reassuranceCancel")}
              </span>
            </motion.div>
          </div>

          <HeroVisual />
        </div>

        <motion.div
          className="mt-14"
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...softSpring, delay: 0.38 }}
        >
          <p className="mb-3 text-sm font-medium text-[var(--ink-muted)]">
            {t("popular")}
          </p>
          <div className="overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <motion.div
              className="flex gap-2 px-0.5 py-2"
              variants={reduce ? undefined : chipStagger}
              initial={reduce ? false : "hidden"}
              animate="show"
            >
              {featured.map((category) => (
                <motion.div
                  key={category.id}
                  variants={reduce ? undefined : chipItem}
                  whileHover={reduce ? undefined : { y: -2 }}
                  whileTap={reduce ? undefined : { scale: 0.98 }}
                  transition={snappySpring}
                  className="shrink-0"
                >
                  <Link
                    href={`/uzklausa?category=${category.id}`}
                    className="inline-block rounded-full border border-[var(--line)] bg-white/70 px-4 py-2 text-sm font-medium text-[var(--ink)] backdrop-blur transition-colors hover:border-[var(--pine)] hover:bg-[var(--pine-soft)]"
                  >
                    {tCatalog(`categories.${category.id}.label`)}
                  </Link>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
