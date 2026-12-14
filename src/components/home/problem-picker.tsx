"use client";

import { useState } from "react";
import {
  Armchair,
  ArrowRight,
  Clock,
  Droplets,
  Hammer,
  PaintRoller,
  Sparkles,
  Trees,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { CategoryId } from "@/config/catalog";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

export type PickerJob = {
  categoryId: CategoryId;
  problemId: string;
  label: string;
  price: string;
  duration: string | null;
};

type Props = {
  jobs: PickerJob[];
  labels: {
    title: string;
    hours: string;
    pick: string;
    priceNote: string;
    duration: string;
    cta: string;
    microcopy: string;
    other: string;
  };
};

const icons: Partial<Record<CategoryId, LucideIcon>> = {
  santechnikas: Droplets,
  elektrikas: Zap,
  baldininkas: Armchair,
  dazytojas: PaintRoller,
  meistras: Hammer,
  valymas: Sparkles,
  sodas: Trees,
};

/**
 * Hero booking ticket: tap the job, see its price band, go straight to the
 * request wizard with that job filled in. The first job is preselected so the
 * button works before (and without) JavaScript.
 */
export function ProblemPicker({ jobs, labels }: Props) {
  const [index, setIndex] = useState(0);
  const job = jobs[index];

  if (!job) return null;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[var(--background)] text-[var(--night)] shadow-[0_50px_90px_-40px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.08)]">
      <div className="flex items-end justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
        <h2 className="font-heading text-2xl font-extrabold leading-none tracking-tight sm:text-[1.7rem]">
          {labels.title}
        </h2>
        <p className="flex shrink-0 items-center gap-1.5 pb-0.5 text-xs font-bold tabular-nums text-[var(--night)]/65">
          <Clock aria-hidden className="size-3.5" strokeWidth={2.4} />
          {labels.hours}
        </p>
      </div>

      <div
        role="group"
        aria-label={labels.pick}
        // One swipeable row on phones keeps the price and button on the first screen.
        className="mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-6 sm:pb-0 [&::-webkit-scrollbar]:hidden"
      >
        {jobs.map((item, i) => {
          const Icon = icons[item.categoryId] ?? Wrench;
          const selected = i === index;
          return (
            <button
              key={`${item.categoryId}.${item.problemId}`}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setIndex(i);
                track("hero_problem_picked", {
                  category: item.categoryId,
                  problem: item.problemId,
                });
              }}
              className={cn(
                "flex min-h-12 shrink-0 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--night)]",
                selected
                  ? "border-[var(--night)] bg-[var(--night)] text-white"
                  : "border-[var(--night)]/12 bg-white hover:border-[var(--night)]/45",
              )}
            >
              <Icon
                aria-hidden
                strokeWidth={2.2}
                className={cn(
                  "size-[1.15rem] shrink-0",
                  selected ? "text-[var(--hivis)]" : "text-[var(--pine)]",
                )}
              />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="px-5 pt-3 sm:px-6">
        <Link
          href="/uzklausa"
          onClick={() => track("hero_cta_clicked", { target: "other" })}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-[var(--night)]/70 underline decoration-[var(--night)]/25 underline-offset-4 transition-colors hover:text-[var(--night)]"
        >
          {labels.other}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>

      {/* ticket stub */}
      <div className="relative mt-2 bg-[var(--night-raised)] px-5 pb-5 pt-6 text-white sm:px-6 sm:pb-6">
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-3 -translate-y-1/2 bg-[radial-gradient(circle_at_center,var(--background)_0_5px,transparent_5.5px)] bg-[length:18px_12px] bg-repeat-x"
        />
        <div aria-live="polite">
          <p className="text-sm font-bold text-[var(--night-muted)]">
            {job.label}
          </p>
          <p className="mt-1 font-heading text-[2.6rem] font-extrabold leading-none tracking-tight sm:text-5xl">
            {job.price}
          </p>
          <p className="mt-2 text-sm text-[var(--night-muted)]">
            {job.duration
              ? `${labels.duration} ${job.duration} · ${labels.priceNote}`
              : labels.priceNote}
          </p>
        </div>
        <Link
          href={{
            pathname: "/uzklausa",
            query: { category: job.categoryId, problems: job.problemId },
          }}
          onClick={() =>
            track("hero_cta_clicked", {
              target: "picked",
              category: job.categoryId,
              problem: job.problemId,
            })
          }
          className="mt-5 flex min-h-14 items-center justify-center gap-2 rounded-lg bg-[var(--hivis)] px-7 text-lg font-bold text-[var(--night)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {labels.cta}
          <ArrowRight className="size-5" aria-hidden />
        </Link>
        <p className="mt-3 text-center text-xs text-[var(--night-muted)]">
          {labels.microcopy}
        </p>
      </div>
    </div>
  );
}
