"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import type { CategoryId } from "@/config/catalog";
import { track } from "@/lib/analytics";
import { CutawayHouse } from "@/components/home/cutaway-house";
import { cn } from "@/lib/utils";

export type PickerJob = {
  categoryId: CategoryId;
  problemId: string;
  label: string;
  price: string;
  duration: string | null;
};

type Props = {
  /** Server-rendered badge, headline and lead. */
  children: ReactNode;
  jobs: PickerJob[];
  labels: {
    pick: string;
    priceNote: string;
    duration: string;
    cta: string;
    microcopy: string;
    other: string;
  };
};

/**
 * Hero interaction: tap the job, see its price band, go straight to the
 * request wizard with that job filled in. The first job is preselected so the
 * button works before (and without) JavaScript.
 */
export function ProblemPicker({ children, jobs, labels }: Props) {
  const [index, setIndex] = useState(0);
  const job = jobs[index];

  if (!job) return <div className="max-w-2xl">{children}</div>;

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14">
      <div className="min-w-0">
        {children}

        <div
          role="group"
          aria-label={labels.pick}
          // One swipeable row on phones keeps the price and button on the first screen.
          className="-mx-4 mt-7 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden"
        >
          {jobs.map((item, i) => (
            <button
              key={`${item.categoryId}.${item.problemId}`}
              type="button"
              aria-pressed={i === index}
              onClick={() => {
                setIndex(i);
                track("hero_problem_picked", {
                  category: item.categoryId,
                  problem: item.problemId,
                });
              }}
              className={cn(
                "min-h-12 shrink-0 cursor-pointer rounded-lg border px-4 py-2.5 text-left text-[0.95rem] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
                i === index
                  ? "border-[var(--hivis)] bg-[var(--hivis)] text-[var(--night)]"
                  : "border-[var(--night-line)] text-white hover:border-[var(--night-muted)]",
              )}
            >
              {item.label}
            </button>
          ))}
          <Link
            href="/uzklausa"
            onClick={() => track("hero_cta_clicked", { target: "other" })}
            className="inline-flex min-h-12 shrink-0 items-center rounded-lg border border-dashed border-[var(--night-line)] px-4 py-2.5 text-[0.95rem] font-bold text-[var(--night-muted)] transition-colors hover:border-[var(--night-muted)] hover:text-white"
          >
            {labels.other}
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 rounded-lg border border-[var(--night-line)] bg-[var(--night-raised)] p-5 sm:p-6">
          <div className="min-w-0" aria-live="polite">
            <p className="text-sm font-bold text-[var(--night-muted)]">
              {job.label}
            </p>
            <p className="mt-1 font-heading text-4xl font-extrabold leading-none tracking-tight sm:text-5xl">
              {job.price}
            </p>
            <p className="mt-2 text-sm text-[var(--night-muted)]">
              {job.duration
                ? `${labels.duration} ${job.duration} · ${labels.priceNote}`
                : labels.priceNote}
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto">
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
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-lg bg-[var(--hivis)] px-7 text-lg font-bold text-[var(--night)] transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              {labels.cta}
              <ArrowRight className="size-5" aria-hidden />
            </Link>
            <p className="text-center text-xs text-[var(--night-muted)]">
              {labels.microcopy}
            </p>
          </div>
        </div>
      </div>

      <CutawayHouse active={job.categoryId} pulse={index} />
    </div>
  );
}
