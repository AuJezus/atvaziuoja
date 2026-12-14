import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { FormError, PageHeader, SourcePill } from "@/components/pro/ui";
import { addBlockAction, deleteBlockAction } from "@/lib/pro/actions";
import { requirePro } from "@/lib/pro/auth";
import {
  busyIntervals,
  dayBounds,
  freeSlotsForDay,
  jobEnd,
  loadBlocks,
  loadJobs,
  workHoursOf,
  type JobRow,
} from "@/lib/pro/data";
import type { ProBlock } from "@/db/schema";
import {
  WEEKDAY_SHORT,
  addDays,
  dayKey,
  formatDuration,
  formatLongDay,
  formatShortDay,
  isDayKey,
  timeValue,
  weekStart,
  weekday,
  serverNow,
} from "@/lib/pro/time";
import { cn } from "@/lib/utils";

export const metadata = { title: "Kalendorius" };

type Props = {
  searchParams: Promise<{ d?: string; klaida?: string }>;
};

type Entry =
  | { kind: "job"; start: number; end: number; job: JobRow }
  | { kind: "block"; start: number; end: number; block: ProBlock }
  | { kind: "free"; start: number; end: number };

export default async function ProCalendarPage({ searchParams }: Props) {
  const pro = await requirePro();
  const params = await searchParams;
  const nowMs = serverNow();
  const today = dayKey(nowMs);
  const day = isDayKey(params.d) ? params.d : today;
  const monday = weekStart(day);
  const week = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
  const weekFrom = dayBounds(week[0]).start;
  const weekTo = dayBounds(week[6]).end;

  const [jobs, blocks] = await Promise.all([
    loadJobs(pro.id),
    loadBlocks(pro.id, weekFrom, weekTo),
  ]);
  const hours = workHoursOf(pro);
  const busy = busyIntervals(jobs, blocks);
  const activeJobs = jobs.filter(
    (job) => job.startsAt && job.status !== "cancelled",
  );

  const perDay = week.map((key) => {
    const bounds = dayBounds(key);
    const dayJobs = activeJobs.filter(
      (job) =>
        job.startsAt!.getTime() >= bounds.start &&
        job.startsAt!.getTime() < bounds.end,
    );
    const free = freeSlotsForDay(key, pro, busy, nowMs);
    const freeMinutes = free.reduce(
      (sum, slot) => sum + (slot.end - slot.start) / 60_000,
      0,
    );
    return { key, bounds, jobs: dayJobs, free, freeMinutes };
  });
  const current = perDay[weekday(day) - 1];

  const entries: Entry[] = [
    ...current.jobs.map(
      (job): Entry => ({
        kind: "job",
        start: job.startsAt!.getTime(),
        end: jobEnd(job),
        job,
      }),
    ),
    ...blocks
      .filter(
        (block) =>
          block.endsAt.getTime() > current.bounds.start &&
          block.startsAt.getTime() < current.bounds.end,
      )
      .map(
        (block): Entry => ({
          kind: "block",
          start: block.startsAt.getTime(),
          end: block.endsAt.getTime(),
          block,
        }),
      ),
    ...current.free.map((slot): Entry => ({ kind: "free", ...slot })),
  ].sort((a, b) => a.start - b.start);

  const worksToday = hours.days.includes(weekday(day));
  const weekFree = perDay.reduce((sum, item) => sum + item.free.length, 0);

  return (
    <div className="pro-rise">
      <PageHeader
        title="Kalendorius"
        subtitle={`${formatShortDay(week[0])} – ${formatShortDay(week[6])} · laisvų laikų: ${weekFree}`}
        action={
          <div className="flex items-center gap-2">
            <Link
              href={`/darbastalis/kalendorius?d=${addDays(day, -7)}`}
              aria-label="Ankstesnė savaitė"
              className="pro-btn pro-btn-sm px-3"
            >
              <ChevronLeft aria-hidden className="size-5" />
            </Link>
            {day !== today && (
              <Link
                href="/darbastalis/kalendorius"
                className="pro-btn pro-btn-sm"
              >
                Šiandien
              </Link>
            )}
            <Link
              href={`/darbastalis/kalendorius?d=${addDays(day, 7)}`}
              aria-label="Kita savaitė"
              className="pro-btn pro-btn-sm px-3"
            >
              <ChevronRight aria-hidden className="size-5" />
            </Link>
          </div>
        }
      />

      <nav
        aria-label="Savaitės dienos"
        className="grid grid-cols-7 gap-1.5 md:gap-2"
      >
        {perDay.map((item, index) => {
          const selected = item.key === day;
          return (
            <Link
              key={item.key}
              href={`/darbastalis/kalendorius?d=${item.key}`}
              aria-current={selected ? "date" : undefined}
              aria-label={formatLongDay(item.key)}
              className={cn(
                "pro-link flex min-h-[68px] flex-col items-center justify-center gap-0.5 rounded-2xl border text-center transition-colors",
                selected
                  ? "border-[var(--pro-lime)] bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]"
                  : "border-[var(--pro-line)] bg-[var(--pro-card)] hover:border-[var(--pro-muted)]",
                item.key === today && !selected && "border-[var(--pro-lime)]",
              )}
            >
              <span className="text-[11px] font-semibold">
                {WEEKDAY_SHORT[index]}
              </span>
              <span className="text-lg leading-none font-bold">
                {Number(item.key.slice(8))}
              </span>
              <span className="flex h-1.5 items-center gap-0.5" aria-hidden>
                {item.jobs.slice(0, 3).map((job) => (
                  <span
                    key={job.id}
                    className={cn(
                      "size-1.5 rounded-full",
                      selected
                        ? "bg-[var(--pro-lime-ink)]"
                        : "bg-[var(--pro-violet)]",
                    )}
                  />
                ))}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <section aria-labelledby="day-title" className="flex flex-col gap-3">
          <h2 id="day-title" className="font-heading text-xl font-bold">
            {formatLongDay(day)}
          </h2>
          <FormError
            show={Boolean(params.klaida)}
            text="Patikrinkite laiką: pabaiga turi būti vėliau nei pradžia."
          />

          {entries.length === 0 && (
            <div className="pro-card border-dashed text-sm text-[var(--pro-muted)]">
              {worksToday
                ? "Šią dieną laisvo laiko nebeliko."
                : "Nedarbo diena. Darbo dienas galite pakeisti nustatymuose."}
            </div>
          )}

          {entries.map((entry) => {
            const time = `${timeValue(entry.start)}–${timeValue(entry.end)}`;
            if (entry.kind === "free") {
              return (
                <div
                  key={`free-${entry.start}`}
                  className="flex items-center justify-between gap-3 rounded-[1.25rem] border-2 border-dashed border-[var(--pro-line)] px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-bold text-[var(--pro-lime)]">
                      Laisva · {time}
                    </p>
                    <p className="text-xs text-[var(--pro-muted)]">
                      {formatDuration(
                        Math.round((entry.end - entry.start) / 60_000),
                      )}
                    </p>
                  </div>
                  <Link
                    href={`/darbastalis/darbai/naujas?d=${day}&t=${timeValue(entry.start)}`}
                    className="pro-btn pro-btn-sm"
                  >
                    <Plus aria-hidden className="size-4" />
                    Darbas
                  </Link>
                </div>
              );
            }
            if (entry.kind === "block") {
              return (
                <div
                  key={entry.block.id}
                  className="pro-card flex items-center justify-between gap-3 bg-[var(--pro-raised)]"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Užimta · {time}</p>
                    {entry.block.note && (
                      <p className="truncate text-sm text-[var(--pro-muted)]">
                        {entry.block.note}
                      </p>
                    )}
                  </div>
                  <form action={deleteBlockAction}>
                    <input type="hidden" name="id" value={entry.block.id} />
                    <input type="hidden" name="day" value={day} />
                    <SubmitButton
                      aria-label={`Pašalinti užimtą laiką ${time}`}
                      className="pro-btn pro-btn-sm pro-btn-quiet px-3"
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </SubmitButton>
                  </form>
                </div>
              );
            }
            const { job } = entry;
            return (
              <Link
                key={job.id}
                href={`/darbastalis/darbai/${job.id}`}
                className={cn(
                  "pro-link pro-card block border-l-4 transition-colors hover:border-[var(--pro-muted)]",
                  job.requestId
                    ? "border-l-[var(--pro-lime)]"
                    : "border-l-[var(--pro-violet)]",
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-lg font-bold">{time}</span>
                  <SourcePill job={job} />
                  {job.status === "done" && (
                    <span className="pro-pill">Atlikta</span>
                  )}
                </div>
                <p className="mt-1 text-base font-bold">{job.title}</p>
                <p className="text-sm text-[var(--pro-muted)]">
                  {[job.clientName, job.address].filter(Boolean).join(" · ") ||
                    formatDuration(job.durationMin)}
                </p>
              </Link>
            );
          })}

          <details className="pro-card">
            <summary className="pro-link flex min-h-11 cursor-pointer items-center rounded-lg text-[15px] font-bold">
              Pažymėti užimtą laiką
            </summary>
            <form
              action={addBlockAction}
              className="mt-3 grid grid-cols-2 gap-3"
            >
              <input type="hidden" name="day" value={day} />
              <div>
                <label className="pro-label" htmlFor="block-from">
                  Nuo
                </label>
                <input
                  id="block-from"
                  name="from"
                  type="time"
                  required
                  defaultValue="12:00"
                  className="pro-input"
                />
              </div>
              <div>
                <label className="pro-label" htmlFor="block-to">
                  Iki
                </label>
                <input
                  id="block-to"
                  name="to"
                  type="time"
                  required
                  defaultValue="13:00"
                  className="pro-input"
                />
              </div>
              <div className="col-span-2">
                <label className="pro-label" htmlFor="block-note">
                  Pastaba (nebūtina)
                </label>
                <input
                  id="block-note"
                  name="note"
                  maxLength={120}
                  placeholder="Pvz., pas gydytoją"
                  className="pro-input"
                />
              </div>
              <SubmitButton className="pro-btn col-span-2">
                Išsaugoti užimtą laiką
              </SubmitButton>
            </form>
          </details>
        </section>

        <aside className="flex flex-col gap-3">
          <section className="pro-card">
            <p className="pro-eyebrow">Darbo laikas</p>
            <p className="mt-2 text-lg font-bold">
              {hours.from}–{hours.to}
            </p>
            <p className="text-sm text-[var(--pro-muted)]">
              {hours.days.map((value) => WEEKDAY_SHORT[value - 1]).join(", ")}
              {!pro.workHours && " · numatytasis, dar nepatvirtintas"}
            </p>
            <Link
              href="/darbastalis/nustatymai"
              className="pro-btn pro-btn-sm mt-3"
            >
              Keisti darbo laiką
            </Link>
          </section>

          <section className="pro-card hidden lg:block">
            <p className="pro-eyebrow">Savaitė</p>
            <ul className="mt-2 divide-y divide-[var(--pro-line)]">
              {perDay.map((item, index) => (
                <li key={item.key}>
                  <Link
                    href={`/darbastalis/kalendorius?d=${item.key}`}
                    className="pro-link flex min-h-11 items-center justify-between gap-3 rounded-lg text-sm"
                  >
                    <span className="font-bold">
                      {WEEKDAY_SHORT[index]} {Number(item.key.slice(8))}
                    </span>
                    <span className="text-[var(--pro-muted)]">
                      {item.jobs.length
                        ? `darbų: ${item.jobs.length}`
                        : "darbų nėra"}
                      {" · "}
                      {item.freeMinutes
                        ? `laisva ${formatDuration(Math.round(item.freeMinutes))}`
                        : "laisvo laiko nėra"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
