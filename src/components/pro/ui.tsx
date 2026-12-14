import { ProLink as Link } from "@/components/pro/link";
import { ChevronRight, MapPin } from "lucide-react";
import type { JobRow } from "@/lib/pro/data";
import {
  formatDuration,
  formatEuro,
  formatWhen,
  timeValue,
} from "@/lib/pro/time";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 pb-4">
      <div className="min-w-0">
        <h1 className="font-heading text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 text-sm text-[var(--pro-muted)] md:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </header>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="pro-link -ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-sm font-semibold text-[var(--pro-muted)] hover:text-[var(--pro-text)]"
    >
      ← {label}
    </Link>
  );
}

export function FormError({ show, text }: { show: boolean; text: string }) {
  if (!show) return null;
  return (
    <p
      role="alert"
      className="rounded-2xl border border-[var(--pro-danger)] px-4 py-3 text-sm font-semibold text-[var(--pro-danger)]"
    >
      {text}
    </p>
  );
}

export function SavedNote({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p
      role="status"
      className="rounded-2xl bg-[var(--pro-raised)] px-4 py-3 text-sm font-semibold text-[var(--pro-lime)]"
    >
      Išsaugota.
    </p>
  );
}

export function SourcePill({ job }: { job: Pick<JobRow, "requestId"> }) {
  return job.requestId ? (
    <span className="pro-pill pro-pill-lime">Atvažiuoja</span>
  ) : (
    <span className="pro-pill pro-pill-violet">Mano klientas</span>
  );
}

export function StatusPill({
  job,
}: {
  job: Pick<JobRow, "status" | "startsAt">;
}) {
  if (job.status === "done") return <span className="pro-pill">Atlikta</span>;
  if (job.status === "cancelled") {
    return <span className="pro-pill pro-pill-muted">Atšaukta</span>;
  }
  if (!job.startsAt) {
    return <span className="pro-pill pro-pill-muted">Laikas nesutartas</span>;
  }
  return null;
}

/** One visit as a tappable row; the whole card opens the job. */
export function JobCard({
  job,
  nowMs,
  timeOnly = false,
}: {
  job: JobRow;
  nowMs: number;
  timeOnly?: boolean;
}) {
  const when = job.startsAt
    ? timeOnly
      ? timeValue(job.startsAt.getTime())
      : formatWhen(job.startsAt.getTime(), nowMs)
    : "Laikas nesutartas";

  return (
    <Link
      href={`/darbastalis/darbai/${job.id}`}
      className={cn(
        "pro-link pro-card flex items-center gap-3 transition-colors hover:border-[var(--pro-muted)]",
        job.status === "cancelled" && "opacity-60",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-heading text-lg font-bold">{when}</span>
          <SourcePill job={job} />
          <StatusPill job={job} />
        </div>
        <p className="mt-1.5 truncate text-base font-bold">{job.title}</p>
        <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-[var(--pro-muted)]">
          {job.clientName && (
            <span className="max-w-[55%] shrink-0 truncate">
              {job.clientName}
            </span>
          )}
          {job.clientName && job.address && <span aria-hidden>·</span>}
          {job.address && (
            <>
              <MapPin aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">{job.address}</span>
            </>
          )}
          {!job.clientName && !job.address && (
            <span>{formatDuration(job.durationMin)}</span>
          )}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {job.price !== null && (
          <span className="text-base font-bold">{formatEuro(job.price)}</span>
        )}
        <ChevronRight aria-hidden className="size-5 text-[var(--pro-muted)]" />
      </div>
    </Link>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="pro-card flex flex-col items-start gap-3 border-dashed py-6">
      <div>
        <p className="font-heading text-lg font-bold">{title}</p>
        <p className="mt-1 text-sm text-[var(--pro-muted)]">{text}</p>
      </div>
      {action}
    </div>
  );
}
