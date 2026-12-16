import type { OfferView } from "@/lib/pro/offers";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-3">
      <dt className="text-xs text-[var(--pro-muted)]">{label}</dt>
      <dd className="mt-0.5 text-base font-bold break-words">{value}</dd>
    </div>
  );
}

/** The job as a fixer may see it before the visit is confirmed. */
export function OfferDetails({ job }: { job: OfferView }) {
  return (
    <>
      <section className="pro-card">
        <dl className="divide-y divide-[var(--pro-line)]">
          {job.problems && (
            <Row label="Ką reikia padaryti" value={job.problems} />
          )}
          <Row label="Vieta" value={job.area} />
          <Row label="Kada" value={job.when} />
          {job.price && (
            <Row label="Klientui rodyta preliminari kaina" value={job.price} />
          )}
          {job.summary && <Row label="Trumpai" value={job.summary} />}
          {job.description && (
            <Row label="Klientas rašo" value={job.description} />
          )}
        </dl>
      </section>

      {job.facts.length > 0 && (
        <section className="pro-card">
          <h2 className="text-sm font-bold">Kliento atsakymai</h2>
          <dl className="mt-1 divide-y divide-[var(--pro-line)]">
            {job.facts.map((fact) => (
              <div
                key={`${fact.label}:${fact.value}`}
                className="flex items-baseline justify-between gap-4 py-2.5"
              >
                <dt className="text-sm text-[var(--pro-muted)]">
                  {fact.label}
                </dt>
                <dd className="text-right text-[15px] font-bold break-words">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {job.photos.length > 0 && (
        <section className="pro-card">
          <h2 className="text-sm font-bold">Kliento nuotraukos</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {job.photos.map((url) => (
              <a
                key={url.slice(-48)}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="block aspect-square overflow-hidden rounded-2xl border border-[var(--pro-line)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="size-full object-cover" />
              </a>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
