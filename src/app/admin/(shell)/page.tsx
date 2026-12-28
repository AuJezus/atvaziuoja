import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { redirect } from "next/navigation";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { requests, type Request } from "@/db/schema";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  adminCloseAbandonedAction,
  adminSetTextsPausedAction,
  adminUpdateStatusAction,
} from "@/lib/actions";
import {
  ABANDONED_AFTER_DAYS,
  ageLabel,
  buildQueue,
  isAbandoned,
  groupFor,
  isStale,
  priorityOf,
  waitingMs,
} from "@/lib/admin-queue";
import { getCategory, getProblemLabels } from "@/config/catalog";
import { cn } from "@/lib/utils";
import { attributionLabel } from "@/lib/attribution";
import { textsPauseState } from "@/lib/sms-pause";

// Always read the session cookie and the table at request time.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Requests",
};

const statusLabels: Record<string, string> = {
  new: "New",
  reviewing: "Finding fixer",
  confirmed: "Confirmed",
  done: "Done",
  cancelled: "Cancelled",
};

const views = [
  { id: "needs", label: "Needs you" },
  { id: "closed", label: "Done & cancelled" },
  { id: "all", label: "All" },
] as const;

type ViewId = (typeof views)[number]["id"];

type Props = {
  searchParams: Promise<{ view?: string; q?: string }>;
};

function matches(row: Request, query: string) {
  const haystack = [
    row.publicCode,
    row.name,
    row.phone,
    row.email,
    row.address,
    row.meistrasName,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

function QuickStatus({
  id,
  status,
  label,
  primary,
  quiet,
}: {
  id: string;
  status: string;
  label: string;
  primary?: boolean;
  /** Skip the cancellation email and SMS to the customer. */
  quiet?: boolean;
}) {
  return (
    <form action={adminUpdateStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      {quiet && <input type="hidden" name="quiet" value="on" />}
      <SubmitButton
        className={cn("pro-btn pro-btn-sm", primary && "pro-btn-primary")}
      >
        {label}
      </SubmitButton>
    </form>
  );
}

function RequestCard({ row, now }: { row: Request; now: number }) {
  const group = groupFor(row.status);
  const triage = row.aiTriage;
  const stale = isStale(row, now);
  const urgent = group !== null && priorityOf(row) === "urgent";
  const problems = getProblemLabels(row.category, row.problems).join(", ");
  const href = `/admin/${row.id}`;

  return (
    <li
      className={cn(
        "pro-card",
        stale && "border-[var(--adm-warn)]",
        group === null && "opacity-80",
      )}
    >
      <Link href={href} className="block">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-heading text-lg font-bold">
            {row.publicCode}
          </span>
          <span className="text-sm font-semibold">
            {getCategory(row.category)?.label ?? row.category}
          </span>
          {urgent && !triage?.spamLikely && (
            <span className="pro-pill pro-pill-danger">Urgent</span>
          )}
          {triage?.spamLikely && (
            <span className="pro-pill pro-pill-muted">Looks like spam</span>
          )}
          {group === null && (
            <span
              className={cn(
                "pro-pill",
                row.status === "cancelled" && "pro-pill-muted",
              )}
            >
              {statusLabels[row.status]}
            </span>
          )}
          {group !== null && (
            <span
              className={cn(
                "ml-auto text-xs",
                stale
                  ? "font-bold text-[var(--adm-warn)]"
                  : "text-[var(--pro-muted)]",
              )}
            >
              {stale ? "Waiting " : ""}
              {ageLabel(waitingMs(row, now))}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          {problems} · {row.address}
        </p>
        <p className="mt-0.5 text-sm text-[var(--ink-muted)]">
          {row.name} · {row.phone}
          {row.status === "confirmed" && row.meistrasName
            ? ` · ${row.meistrasName}, ${row.arrivalWindow ?? ""}`
            : ""}
        </p>
        {row.source ? (
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
            From: {attributionLabel(row)}
          </p>
        ) : null}
        {triage && group !== null && (
          <p className="adm-note mt-3">
            <span className="font-bold text-[var(--pro-violet)]">AI: </span>
            {triage.summary}{" "}
            <span className="text-[var(--ink-muted)]">{triage.nextStep}</span>
          </p>
        )}
      </Link>

      {group !== null && (
        <div className="mt-3 flex flex-wrap gap-2">
          {group === "new" && (
            <Link
              href={`${href}#reply`}
              className="pro-btn pro-btn-sm pro-btn-primary"
            >
              {row.replyDraft ? "Review reply & send" : "Open"}
            </Link>
          )}
          {group === "new" && triage?.spamLikely && (
            <QuickStatus
              id={row.id}
              status="cancelled"
              label="Cancel as spam"
              quiet
            />
          )}
          {group === "finding" && (
            <Link
              href={`${href}#confirm`}
              className="pro-btn pro-btn-sm pro-btn-primary"
            >
              Confirm visit
            </Link>
          )}
          {group === "closeout" && (
            <QuickStatus id={row.id} status="done" label="Mark done" primary />
          )}
          <a href={`tel:${row.phone}`} className="pro-btn pro-btn-sm">
            Call customer
          </a>
        </div>
      )}
    </li>
  );
}

/** Read outside the component so the "now" used for ages is taken once. */
async function loadRequests() {
  const all = await db
    .select()
    .from(requests)
    .orderBy(desc(requests.createdAt));
  return { all, now: Date.now() };
}

export default async function AdminPage({ searchParams }: Props) {
  if (!(await isAdminAuthenticated())) redirect("/admin/login");

  const params = await searchParams;
  const view: ViewId = views.some((entry) => entry.id === params.view)
    ? (params.view as ViewId)
    : "needs";
  const query = (params.q ?? "").trim().toLowerCase();

  const { all, now } = await loadRequests();

  // Requests and completed jobs per source, busiest first.
  const bySource = new Map<string, { total: number; done: number }>();
  for (const row of all) {
    const key = row.source ?? "unknown";
    const entry = bySource.get(key) ?? { total: 0, done: 0 };
    entry.total += 1;
    if (row.status === "done") entry.done += 1;
    bySource.set(key, entry);
  }
  const sources = [...bySource.entries()].sort(
    (a, b) => b[1].total - a[1].total,
  );

  const open = all.filter((row) => groupFor(row.status) !== null);
  const closed = all.filter((row) => groupFor(row.status) === null);
  const counts: Record<ViewId, number> = {
    needs: open.length,
    closed: closed.length,
    all: all.length,
  };

  // Searching looks everywhere, so an old request is found from any tab.
  const searched = query ? all.filter((row) => matches(row, query)) : null;
  const queue = buildQueue(open, now);
  const abandoned = open.filter((row) => isAbandoned(row, now)).length;
  const flat = searched ?? (view === "closed" ? closed : all);
  const pause = await textsPauseState();

  return (
    <>
      <form
        action={adminSetTextsPausedAction}
        className={cn(
          "pro-card mb-4 flex flex-wrap items-center justify-between gap-3",
          !pause && "border-dashed",
        )}
      >
        <input type="hidden" name="paused" value={pause ? "0" : "1"} />
        <p className="text-sm text-[var(--ink-muted)]">
          {pause ? (
            <>
              <strong className="text-[var(--pro-text)]">
                Texts (SMS) are paused.
              </strong>{" "}
              Nothing is sent from the phone; customers and signed-up fixers
              still get email.
              {pause.byEnv &&
                " Paused by SMS_PAUSED in Vercel: remove it there and redeploy."}
            </>
          ) : (
            "Texts (SMS) are being sent."
          )}
        </p>
        {!pause?.byEnv && (
          <SubmitButton
            className={cn("pro-btn pro-btn-sm", pause && "pro-btn-primary")}
          >
            {pause ? "Send texts again" : "Pause all texts"}
          </SubmitButton>
        )}
      </form>
      <div className="pro-rise">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1">
            {views.map((entry) => (
              <Link
                key={entry.id}
                href={
                  entry.id === "needs" ? "/admin" : `/admin?view=${entry.id}`
                }
                aria-current={
                  !searched && view === entry.id ? "page" : undefined
                }
                className={cn(
                  "pro-link inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-bold",
                  !searched && view === entry.id
                    ? "border-[var(--pro-lime)] bg-[var(--pro-lime)] text-[var(--pro-lime-ink)]"
                    : "border-[var(--pro-line)] text-[var(--pro-muted)] hover:text-[var(--pro-text)]",
                )}
              >
                {entry.label}
                <span className="opacity-70">{counts[entry.id]}</span>
              </Link>
            ))}
          </div>
          <form
            action="/admin"
            className="flex w-full gap-2 sm:ml-auto sm:w-auto"
          >
            <input
              type="search"
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search code, name, phone"
              aria-label="Search requests"
              className="pro-input sm:w-64"
            />
          </form>
        </div>

        {searched ? (
          <section className="mt-6">
            <h1 className="font-heading text-xl font-bold">
              {searched.length} found for “{params.q}”
            </h1>
            <ul className="mt-3 space-y-3">
              {searched.map((row) => (
                <RequestCard key={row.id} row={row} now={now} />
              ))}
            </ul>
          </section>
        ) : view === "needs" ? (
          <>
            {abandoned > 0 && (
              <form
                action={adminCloseAbandonedAction}
                className="adm-note adm-note-warn mt-6 flex flex-wrap items-center gap-3 p-4"
              >
                <p className="min-w-0 flex-1 basis-56 text-sm">
                  <span className="font-bold text-[var(--adm-warn)]">
                    {abandoned}{" "}
                    {abandoned === 1 ? "request has" : "requests have"} waited
                    more than {ABANDONED_AFTER_DAYS} days.
                  </span>{" "}
                  Close them without messaging the customers. They stay
                  searchable under Done &amp; cancelled.
                </p>
                <SubmitButton className="pro-btn pro-btn-sm">
                  Close {abandoned} quietly
                </SubmitButton>
              </form>
            )}
            {queue.length === 0 ? (
              <div className="pro-card mt-6 border-dashed py-8">
                <h1 className="font-heading text-xl font-bold">
                  Nothing needs you right now
                </h1>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  New requests show up here with an AI summary and a drafted
                  reply, and you get a Telegram alert.
                </p>
              </div>
            ) : (
              queue.map((group, index) => (
                <section key={group.id} className="mt-6">
                  {index === 0 && (
                    <h1 className="sr-only">Requests that need you</h1>
                  )}
                  <h2 className="font-heading text-xl font-bold">
                    {group.title}{" "}
                    <span className="text-[var(--ink-muted)]">
                      {group.rows.length}
                    </span>
                  </h2>
                  <p className="text-sm text-[var(--ink-muted)]">
                    {group.hint}
                  </p>
                  <ul className="mt-3 space-y-3">
                    {group.rows.map((row) => (
                      <RequestCard key={row.id} row={row} now={now} />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </>
        ) : flat.length === 0 ? (
          <div className="pro-card mt-6 border-dashed py-8 text-[var(--pro-muted)]">
            No requests here yet.
          </div>
        ) : (
          <section className="mt-6">
            <h1 className="sr-only">
              {view === "closed"
                ? "Done and cancelled requests"
                : "All requests"}
            </h1>
            <ul className="space-y-3">
              {flat.map((row) => (
                <RequestCard key={row.id} row={row} now={now} />
              ))}
            </ul>
          </section>
        )}

        {sources.length > 0 ? (
          <section className="pro-card mt-10">
            <h2 className="pro-eyebrow">Where requests come from</h2>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--ink-muted)]">
              {sources.map(([source, count]) => (
                <li key={source}>
                  <span className="text-[var(--ink)]">{source}</span>:{" "}
                  {count.total} requests, {count.done} done
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
