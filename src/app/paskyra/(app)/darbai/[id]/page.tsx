import { ProLink as Link } from "@/components/pro/link";
import { SubmitButton } from "@/components/pro/pending";
import { notFound } from "next/navigation";
import { Check, FileText, MapPin, Pencil, Phone } from "lucide-react";
import {
  BackLink,
  FormError,
  SourcePill,
  StatusPill,
} from "@/components/pro/ui";
import { completeJobAction, setJobStatusAction } from "@/lib/pro/actions";
import { requirePro } from "@/lib/pro/auth";
import { reviewForRequest } from "@/lib/closeout/service";
import { loadJob } from "@/lib/pro/data";
import {
  DOCS_PATH,
  KIND_TITLE,
  docNumber,
  loadJobDocuments,
} from "@/lib/pro/documents";
import { formatMoney } from "@/lib/pro/money";
import {
  dayKey,
  formatDuration,
  formatEuro,
  formatLongDay,
  timeValue,
} from "@/lib/pro/time";

export const metadata = { title: "Darbas" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ klaida?: string }>;
};

export default async function ProJobPage({ params, searchParams }: Props) {
  const pro = await requirePro();
  const { id } = await params;
  const { klaida } = await searchParams;
  const row = await loadJob(pro.id, id);
  if (!row) notFound();
  const { job, client } = row;
  const documents = await loadJobDocuments(pro.id, job.id);
  const hasInvoice = documents.some(
    (doc) => doc.kind === "invoice" && doc.status === "issued",
  );

  const review =
    job.requestId && job.status === "done"
      ? await reviewForRequest(job.requestId)
      : null;

  const startMs = job.startsAt?.getTime();
  const phone = client?.phone;
  const address = job.address ?? client?.address;

  return (
    <div className="pro-rise mx-auto flex max-w-2xl flex-col gap-4">
      <div>
        <BackLink href="/paskyra/darbai" label="Darbai" />
        <div className="flex flex-wrap items-center gap-2">
          <SourcePill job={job} />
          <StatusPill job={job} />
        </div>
        <h1 className="font-heading mt-2 text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {job.title}
        </h1>
        <p className="mt-1 text-base text-[var(--pro-muted)]">
          {startMs
            ? `${formatLongDay(dayKey(startMs))}, ${timeValue(startMs)} · ${formatDuration(job.durationMin)}`
            : "Laikas dar nesutartas"}
        </p>
      </div>

      <FormError
        show={Boolean(klaida)}
        text="Patikrinkite sumą: tik skaičiai, pvz. 65 arba 65,50."
      />

      {job.status === "scheduled" && (
        <section className="rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)]">
          <form action={completeJobAction} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={job.id} />
            <label htmlFor="done-price" className="text-sm font-bold">
              Kiek gavote už darbą, €
            </label>
            <input
              id="done-price"
              name="price"
              inputMode="decimal"
              pattern="[0-9]+([.,][0-9]{1,2})?"
              defaultValue={job.price ?? ""}
              placeholder="0"
              className="min-h-14 w-full rounded-2xl border-2 border-[var(--pro-lime-ink)] bg-transparent px-4 text-2xl font-bold text-[var(--pro-lime-ink)] placeholder:text-[var(--pro-lime-ink)]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pro-lime-ink)]"
            />
            <SubmitButton className="pro-link inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[var(--pro-lime-ink)] px-5 text-base font-bold text-[var(--pro-lime)]">
              <Check aria-hidden className="size-5" />
              Darbas atliktas
            </SubmitButton>
          </form>
        </section>
      )}

      {job.status === "done" && (
        <section className="pro-card">
          <p className="pro-eyebrow">Uždirbta</p>
          <p className="font-heading mt-1 text-4xl font-bold">
            {job.price !== null ? formatEuro(job.price) : "Suma neįrašyta"}
          </p>
          {job.doneAt && (
            <p className="mt-1 text-sm text-[var(--pro-muted)]">
              Užbaigta{" "}
              {formatLongDay(dayKey(job.doneAt.getTime())).toLowerCase()}
            </p>
          )}
          {!hasInvoice && (
            <Link
              href={`${DOCS_PATH}/naujas?tipas=saskaita&darbas=${job.id}`}
              className="pro-btn pro-btn-primary mt-4 w-full"
            >
              <FileText aria-hidden className="size-4" />
              Išrašyti sąskaitą
            </Link>
          )}
        </section>
      )}

      {review && (
        <section className="pro-card">
          <p className="pro-eyebrow">Kliento atsiliepimas</p>
          <p
            className="mt-1 text-2xl tracking-widest text-[var(--pro-lime)]"
            aria-label={`${review.rating} iš 5`}
          >
            {"★".repeat(review.rating)}
            <span className="text-[var(--pro-line)]">
              {"★".repeat(5 - review.rating)}
            </span>
          </p>
          {review.text && (
            <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">
              {review.text}
            </p>
          )}
          <p className="mt-2 text-sm text-[var(--pro-muted)]">
            {review.authorName}. Atsiliepimas rodomas Atvažiuoja.lt svetainėje.
          </p>
        </section>
      )}

      <section className="pro-card flex flex-col gap-3">
        <p className="pro-eyebrow">Klientas</p>
        {client ? (
          <Link
            href={`/paskyra/klientai/${client.id}`}
            className="pro-link rounded-lg text-lg font-bold underline-offset-4 hover:underline"
          >
            {client.name}
          </Link>
        ) : (
          <p className="text-[var(--pro-muted)]">Klientas nepriskirtas</p>
        )}
        {address && <p className="text-[15px]">{address}</p>}
        {(phone || address) && (
          <div className="grid grid-cols-2 gap-3">
            {phone && (
              <a href={`tel:${phone.replace(/\s/g, "")}`} className="pro-btn">
                <Phone aria-hidden className="size-4" />
                Skambinti
              </a>
            )}
            {address && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`}
                target="_blank"
                rel="noreferrer"
                className="pro-btn"
              >
                <MapPin aria-hidden className="size-4" />
                Maršrutas
              </a>
            )}
          </div>
        )}
      </section>

      {job.status !== "cancelled" && (
        <section className="pro-card flex flex-col gap-3">
          <p className="pro-eyebrow">Sąmata ir sąskaita</p>
          {documents.map((doc) => (
            <Link
              key={doc.id}
              href={`${DOCS_PATH}/${doc.id}`}
              className="pro-link flex min-h-11 items-center gap-2 rounded-lg text-[15px] font-bold underline-offset-4 hover:underline"
            >
              <FileText
                aria-hidden
                className="size-4 shrink-0 text-[var(--pro-muted)]"
              />
              <span className="min-w-0 flex-1 truncate">
                {KIND_TITLE[doc.kind]} {docNumber(doc)}
                {doc.status === "void" ? " (anuliuota)" : ""}
              </span>
              <span>{formatMoney(doc.total)}</span>
            </Link>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <Link
              href={`${DOCS_PATH}/naujas?tipas=samata&darbas=${job.id}`}
              className="pro-btn"
            >
              Sąmata
            </Link>
            <Link
              href={`${DOCS_PATH}/naujas?tipas=saskaita&darbas=${job.id}`}
              className="pro-btn"
            >
              Sąskaita
            </Link>
          </div>
        </section>
      )}

      {job.note && (
        <section className="pro-card">
          <p className="pro-eyebrow">Pastabos</p>
          <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">
            {job.note}
          </p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href={`/paskyra/darbai/${job.id}/keisti`} className="pro-btn">
          <Pencil aria-hidden className="size-4" />
          Keisti
        </Link>
        <form action={setJobStatusAction} className="contents">
          <input type="hidden" name="id" value={job.id} />
          {job.status === "scheduled" && job.requestId ? (
            // Atvažiuoja has promised this visit to the customer, so a pro
            // cannot silently drop it: they have to tell us.
            <Link href="/kontaktai" className="pro-btn pro-btn-danger">
              Negaliu atvykti
            </Link>
          ) : job.status === "scheduled" ? (
            <SubmitButton
              name="status"
              value="cancelled"
              className="pro-btn pro-btn-danger"
            >
              Atšaukti darbą
            </SubmitButton>
          ) : (
            <SubmitButton name="status" value="scheduled" className="pro-btn">
              Grąžinti į suplanuotus
            </SubmitButton>
          )}
        </form>
      </div>
    </div>
  );
}
