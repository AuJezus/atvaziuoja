import { loadOpenOffersForPro, offerView } from "@/lib/pro/offers";
import { ProLink as Link } from "@/components/pro/link";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { EmptyState, JobCard } from "@/components/pro/ui";
import { DOCS_PATH, isUnpaid, loadDocuments } from "@/lib/pro/documents";
import { formatMoney } from "@/lib/pro/money";
import { requirePro } from "@/lib/pro/auth";
import {
  busyIntervals,
  dayBounds,
  freeSlotsForDay,
  jobEnd,
  loadBlocks,
  loadJobs,
} from "@/lib/pro/data";
import {
  addDays,
  dayKey,
  formatEuro,
  formatLongDay,
  formatMonth,
  formatMonthIn,
  formatMonthShort,
  monthKey,
  shiftMonth,
  timeValue,
  serverNow,
} from "@/lib/pro/time";

export const metadata = { title: "Šiandien" };

const MONTHS_SHOWN = 6;

export default async function ProTodayPage() {
  const pro = await requirePro();
  const nowMs = serverNow();
  const today = dayKey(nowMs);
  const tomorrow = addDays(today, 1);
  const todayBounds = dayBounds(today);
  const tomorrowEnd = dayBounds(tomorrow).end;

  const [jobs, blocks, documents, offers] = await Promise.all([
    loadJobs(pro.id),
    loadBlocks(pro.id, todayBounds.start, tomorrowEnd),
    loadDocuments(pro.id),
    loadOpenOffersForPro(pro.id),
  ]);
  const unpaid = documents.filter(isUnpaid);
  const unpaidTotal = unpaid.reduce((sum, doc) => sum + doc.total, 0);
  const overdue = unpaid.filter((doc) => doc.dueDate && doc.dueDate < today);

  // Income = finished jobs, counted in the month they were finished.
  const thisMonth = monthKey(nowMs);
  const months = Array.from({ length: MONTHS_SHOWN }, (_, index) =>
    shiftMonth(thisMonth, index - (MONTHS_SHOWN - 1)),
  );
  const earned = new Map(months.map((month) => [month, 0]));
  let doneThisMonth = 0;
  for (const job of jobs) {
    if (job.status !== "done" || job.price === null || !job.doneAt) continue;
    const month = monthKey(job.doneAt.getTime());
    if (earned.has(month)) earned.set(month, earned.get(month)! + job.price);
    if (month === thisMonth) doneThisMonth += 1;
  }
  const monthTotal = earned.get(thisMonth) ?? 0;
  const lastTotal = earned.get(shiftMonth(thisMonth, -1)) ?? 0;
  const peak = Math.max(...earned.values(), 1);
  const scheduled = jobs.filter((job) => job.status === "scheduled");
  const planned = scheduled
    .filter(
      (job) =>
        job.price !== null &&
        job.startsAt &&
        monthKey(job.startsAt.getTime()) === thisMonth,
    )
    .reduce((sum, job) => sum + job.price!, 0);

  const todays = scheduled
    .filter(
      (job) =>
        job.startsAt &&
        job.startsAt.getTime() >= todayBounds.start &&
        job.startsAt.getTime() < todayBounds.end,
    )
    .sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime());
  // Visits whose time has passed but nobody said how they went.
  const toClose = scheduled
    .filter((job) => job.startsAt && jobEnd(job) < nowMs)
    .filter((job) => !todays.includes(job))
    .sort((a, b) => b.startsAt!.getTime() - a.startsAt!.getTime());
  const unscheduled = scheduled.filter((job) => !job.startsAt);
  const upcoming = scheduled
    .filter((job) => job.startsAt && job.startsAt.getTime() >= todayBounds.end)
    .sort((a, b) => a.startsAt!.getTime() - b.startsAt!.getTime())
    .slice(0, 3);

  const busy = busyIntervals(jobs, blocks);
  const freeToday = freeSlotsForDay(today, pro, busy, nowMs);
  const freeTomorrow = freeSlotsForDay(tomorrow, pro, busy, nowMs);
  const firstName = pro.name.trim().split(/\s+/)[0];
  const isNew = jobs.length === 0;

  return (
    <div className="pro-rise flex flex-col gap-4 md:gap-5">
      <header>
        <h1 className="font-heading text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          Labas, {firstName}
        </h1>
        <p className="mt-1 text-sm text-[var(--pro-muted)] md:text-base">
          {formatLongDay(today)}
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:items-start">
        <section
          aria-label="Pajamos"
          className="rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)] md:p-6"
        >
          <p className="text-sm font-bold">
            Uždirbta: {formatMonth(thisMonth)}
          </p>
          <p className="font-heading mt-1 text-5xl leading-none font-bold tracking-[-0.03em] md:text-6xl">
            {formatEuro(monthTotal)}
          </p>
          <p className="mt-2.5 text-sm font-semibold">
            {doneThisMonth > 0
              ? `Užbaigta darbų: ${doneThisMonth}`
              : "Šį mėnesį dar nėra užbaigtų darbų"}
            {lastTotal > 0 &&
              ` · ${formatMonthIn(shiftMonth(thisMonth, -1))} buvo ${formatEuro(lastTotal)}`}
          </p>

          <div
            className="mt-5 flex h-24 items-end gap-2"
            role="img"
            aria-label={`Pajamos per ${MONTHS_SHOWN} mėnesius: ${months
              .map(
                (month) =>
                  `${formatMonth(month)} ${formatEuro(earned.get(month)!)}`,
              )
              .join(", ")}`}
          >
            {months.map((month) => {
              const value = earned.get(month)!;
              return (
                <div
                  key={month}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <div
                    className={
                      month === thisMonth
                        ? "w-full rounded-lg bg-[var(--pro-lime-ink)]"
                        : "w-full rounded-lg bg-[var(--pro-lime-ink)]/25"
                    }
                    style={{ height: `${Math.max(6, (value / peak) * 100)}%` }}
                  />
                  <span className="text-[11px] font-bold">
                    {formatMonthShort(month)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--pro-lime-ink)]/20 pt-4">
            <p className="text-sm font-semibold">
              Dar suplanuota šį mėnesį
              <br />
              <span className="text-lg font-bold">{formatEuro(planned)}</span>
            </p>
            <Link
              href="/darbastalis/darbai?rodyti=atlikti"
              className="pro-link inline-flex min-h-11 items-center gap-1 rounded-xl bg-[var(--pro-lime-ink)] px-3.5 text-sm font-bold text-[var(--pro-lime)]"
            >
              Atlikti darbai
              <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          </div>
        </section>

        <div className="flex flex-col gap-4">
          {offers.length > 0 && (
            <section className="pro-card border-[var(--pro-lime)]">
              <p className="pro-eyebrow">
                Nauji darbo pasiūlymai · {offers.length}
              </p>
              <ul className="mt-2 flex flex-col divide-y divide-[var(--pro-line)]">
                {offers.map(({ offer, request }) => {
                  const job = offerView(request);
                  return (
                    <li key={offer.id}>
                      <Link
                        href={`/p/${offer.token}`}
                        className="pro-link flex items-center justify-between gap-3 rounded-lg py-3"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-bold">
                            {job.category}
                            {job.problems ? `: ${job.problems}` : ""}
                          </span>
                          <span className="block truncate text-sm text-[var(--pro-muted)]">
                            {job.area} · {job.when}
                            {job.price ? ` · ${job.price}` : ""}
                          </span>
                        </span>
                        <span className="pro-pill pro-pill-lime shrink-0">
                          Atsakyti
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {isNew && (
            <section className="pro-card">
              <p className="pro-eyebrow">Pradžia per 2 minutes</p>
              <ol className="mt-3 flex flex-col gap-2 text-[15px] font-semibold">
                <li className="flex items-center gap-3">
                  <span
                    className={
                      pro.workHours
                        ? "flex size-7 items-center justify-center rounded-full bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]"
                        : "flex size-7 items-center justify-center rounded-full border border-[var(--pro-line)] text-sm"
                    }
                  >
                    {pro.workHours ? (
                      <Check aria-hidden className="size-4" />
                    ) : (
                      "1"
                    )}
                  </span>
                  <Link
                    href="/darbastalis/nustatymai"
                    className="pro-link underline-offset-4 hover:underline"
                  >
                    Nustatykite darbo laiką
                  </Link>
                </li>
                <li className="flex items-center gap-3">
                  <span className="flex size-7 items-center justify-center rounded-full border border-[var(--pro-line)] text-sm">
                    2
                  </span>
                  <Link
                    href="/darbastalis/darbai/naujas"
                    className="pro-link underline-offset-4 hover:underline"
                  >
                    Įrašykite pirmą darbą
                  </Link>
                </li>
                <li className="flex items-center gap-3">
                  <span
                    className={
                      pro.seller
                        ? "flex size-7 items-center justify-center rounded-full bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]"
                        : "flex size-7 items-center justify-center rounded-full border border-[var(--pro-line)] text-sm"
                    }
                  >
                    {pro.seller ? (
                      <Check aria-hidden className="size-4" />
                    ) : (
                      "3"
                    )}
                  </span>
                  <Link
                    href="/darbastalis/nustatymai#rekvizitai"
                    className="pro-link underline-offset-4 hover:underline"
                  >
                    Įrašykite sąskaitų rekvizitus
                  </Link>
                </li>
              </ol>
              <p className="mt-3 text-sm text-[var(--pro-muted)]">
                Užbaigus darbą, pajamos atsiranda čia pačios.
              </p>
            </section>
          )}

          <section className="pro-card">
            <div className="flex items-center justify-between gap-2">
              <p className="pro-eyebrow">Laisvas laikas</p>
              <Link
                href="/darbastalis/kalendorius"
                className="pro-link min-h-11 content-center rounded-lg text-sm font-bold text-[var(--pro-lime)]"
              >
                Kalendorius
              </Link>
            </div>
            <dl className="mt-1 grid grid-cols-2 gap-3">
              {[
                { label: "Šiandien", slots: freeToday },
                { label: "Rytoj", slots: freeTomorrow },
              ].map(({ label, slots }) => (
                <div
                  key={label}
                  className="rounded-2xl bg-[var(--pro-raised)] p-3"
                >
                  <dt className="text-xs font-semibold text-[var(--pro-muted)]">
                    {label}
                  </dt>
                  <dd className="mt-1 text-[15px] leading-snug font-bold">
                    {slots.length
                      ? slots
                          .slice(0, 2)
                          .map(
                            (slot) =>
                              `${timeValue(slot.start)}–${timeValue(slot.end)}`,
                          )
                          .join(", ")
                      : "Laisvo laiko nėra"}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      {unpaid.length > 0 && (
        <Link
          href={DOCS_PATH}
          className="pro-link pro-card flex items-center gap-3 transition-colors hover:border-[var(--pro-muted)]"
        >
          <div className="min-w-0 flex-1">
            <p className="pro-eyebrow">Laukia apmokėjimo</p>
            <p className="font-heading mt-1 text-2xl font-bold">
              {formatMoney(unpaidTotal)}
            </p>
            <p className="mt-0.5 text-sm text-[var(--pro-muted)]">
              Neapmokėtų sąskaitų: {unpaid.length}
              {overdue.length > 0 ? ` · vėluoja: ${overdue.length}` : ""}
            </p>
          </div>
          <ArrowUpRight
            aria-hidden
            className="size-5 text-[var(--pro-muted)]"
          />
        </Link>
      )}

      {toClose.length > 0 && (
        <section aria-labelledby="to-close">
          <h2 id="to-close" className="pro-eyebrow mb-2">
            Ar šie darbai atlikti? · {toClose.length}
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {toClose.slice(0, 4).map((job) => (
              <JobCard key={job.id} job={job} nowMs={nowMs} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="today-jobs">
        <h2 id="today-jobs" className="pro-eyebrow mb-2">
          Šiandien · {todays.length}{" "}
          {todays.length === 1 ? "vizitas" : "vizitai"}
        </h2>
        {todays.length ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {todays.map((job) => (
              <JobCard key={job.id} job={job} nowMs={nowMs} timeOnly />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Šiandien vizitų nėra"
            text="Įrašykite darbą, kurį sutarėte patys, arba laukite užsakymo iš Atvažiuoja."
            action={
              <Link
                href="/darbastalis/darbai/naujas"
                className="pro-btn pro-btn-primary"
              >
                <Plus aria-hidden className="size-5" />
                Naujas darbas
              </Link>
            }
          />
        )}
      </section>

      {unscheduled.length > 0 && (
        <section aria-labelledby="unscheduled">
          <h2 id="unscheduled" className="pro-eyebrow mb-2">
            Reikia sutarti laiką · {unscheduled.length}
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {unscheduled.slice(0, 4).map((job) => (
              <JobCard key={job.id} job={job} nowMs={nowMs} />
            ))}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section aria-labelledby="upcoming">
          <h2 id="upcoming" className="pro-eyebrow mb-2">
            Artimiausi
          </h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {upcoming.map((job) => (
              <JobCard key={job.id} job={job} nowMs={nowMs} />
            ))}
          </div>
        </section>
      )}

      {todays.length > 0 && (
        <Link
          href="/darbastalis/darbai/naujas"
          aria-label="Naujas darbas"
          className="pro-link fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-[var(--pro-lime)] text-[var(--pro-lime-ink)] shadow-lg shadow-black/40 md:hidden"
        >
          <Plus aria-hidden className="size-7" />
        </Link>
      )}
    </div>
  );
}
