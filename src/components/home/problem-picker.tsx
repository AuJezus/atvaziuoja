"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Armchair,
  ArrowRight,
  Check,
  ChevronDown,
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

export type PickerGroup = { id: string; label: string; jobs: PickerJob[] };

type Props = {
  jobs: PickerJob[];
  /** Every priced catalog job, grouped by trade, for the phone picker sheet. */
  groups: PickerGroup[];
  labels: {
    title: string;
    hours: string;
    pick: string;
    priceNote: string;
    duration: string;
    cta: string;
    microcopy: string;
    other: string;
    change: string;
    sheetHint: string;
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
export function ProblemPicker({ jobs, groups, labels }: Props) {
  const [job, setJob] = useState<PickerJob | undefined>(jobs[0]);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (!job) return null;

  const isSame = (item: PickerJob) =>
    item.categoryId === job.categoryId && item.problemId === job.problemId;
  const pick = (item: PickerJob) => {
    setJob(item);
    track("hero_problem_picked", {
      category: item.categoryId,
      problem: item.problemId,
    });
  };
  const JobIcon = icons[job.categoryId] ?? Wrench;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[var(--paper)] text-[var(--night)] shadow-[0_50px_90px_-40px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.08)]">
      <div className="flex items-end justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
        <h2 className="font-heading text-2xl font-extrabold leading-none tracking-tight sm:text-[1.7rem]">
          {labels.title}
        </h2>
        <p className="flex shrink-0 items-center gap-1.5 pb-0.5 text-xs font-bold tabular-nums text-[var(--night)]/65">
          <Clock aria-hidden className="size-3.5" strokeWidth={2.4} />
          {labels.hours}
        </p>
      </div>

      {/* Phones: one big field that opens a full list, no sideways scrolling. */}
      <div className="mt-4 px-5 sm:hidden">
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setSheetOpen(true)}
          className="flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-xl border-2 border-[var(--night)] bg-white px-4 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--night)]"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[var(--night)] text-[var(--hivis)]">
            <JobIcon aria-hidden className="size-5" strokeWidth={2.2} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-extrabold leading-tight">
              {job.label}
            </span>
            <span className="block text-xs font-bold text-[var(--night)]/60">
              {labels.change}
            </span>
          </span>
          <ChevronDown aria-hidden className="size-5 shrink-0" strokeWidth={2.6} />
        </button>
      </div>

      <div
        role="group"
        aria-label={labels.pick}
        className="mt-4 hidden grid-cols-2 gap-2 px-6 sm:grid"
      >
        {jobs.map((item) => {
          const Icon = icons[item.categoryId] ?? Wrench;
          const selected = isSame(item);
          return (
            <button
              key={`${item.categoryId}.${item.problemId}`}
              type="button"
              aria-pressed={selected}
              onClick={() => pick(item)}
              className={cn(
                "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-sm font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--night)]",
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
                  selected ? "text-[var(--hivis)]" : "text-[#5c3d8a]",
                )}
              />
              {item.label}
            </button>
          );
        })}
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          className="site-dark max-h-[88dvh] gap-0 rounded-t-2xl border-[var(--line)] p-0"
        >
          <SheetHeader className="border-b border-[var(--line)] px-5 pb-3 pt-5">
            <SheetTitle className="font-heading text-xl font-extrabold">
              {labels.title}
            </SheetTitle>
            <SheetDescription>{labels.sheetHint}</SheetDescription>
          </SheetHeader>
          <div className="overflow-y-auto overscroll-contain px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {groups.map((group) => {
              return (
                <section key={group.id} aria-label={group.label}>
                  <h3 className="sticky top-0 z-10 bg-[var(--popover)] px-2 pb-1.5 pt-4 text-xs font-bold uppercase tracking-[0.1em] text-[var(--hivis)]">
                    {group.label}
                  </h3>
                  <ul>
                    {group.jobs.map((item) => {
                      const Icon = icons[item.categoryId] ?? Wrench;
                      const selected = isSame(item);
                      return (
                        <li key={`${group.id}.${item.categoryId}.${item.problemId}`}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              pick(item);
                              setSheetOpen(false);
                            }}
                            className={cn(
                              "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left focus-visible:outline-2 focus-visible:outline-[var(--hivis)]",
                              selected && "bg-[var(--secondary)]",
                            )}
                          >
                            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--secondary)] text-[var(--hivis)]">
                              <Icon aria-hidden className="size-[1.1rem]" strokeWidth={2.2} />
                            </span>
                            <span className="min-w-0 flex-1 text-[0.95rem] font-bold leading-tight">
                              {item.label}
                            </span>
                            <span className="shrink-0 text-sm tabular-nums text-[var(--muted-foreground)]">
                              {item.price}
                            </span>
                            {selected ? (
                              <Check aria-hidden className="size-4 shrink-0 text-[var(--hivis)]" strokeWidth={3} />
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
            <Link
              href="/uzklausa"
              onClick={() => track("hero_cta_clicked", { target: "other" })}
              className="mx-2 mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--line)] text-sm font-bold"
            >
              {labels.other}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </SheetContent>
      </Sheet>

      <div className="hidden px-6 pt-3 sm:block">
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
          className="absolute inset-x-0 top-0 h-3 -translate-y-1/2 bg-[radial-gradient(circle_at_center,var(--paper)_0_5px,transparent_5.5px)] bg-[length:18px_12px] bg-repeat-x"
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
