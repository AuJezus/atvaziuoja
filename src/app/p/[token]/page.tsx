import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SubmitButton } from "@/components/pro/pending";
import { answerOfferAction } from "@/lib/pro/offer-actions";
import {
  loadOfferByToken,
  offerView,
  requestIsOpenForOffers,
} from "@/lib/pro/offers";

type Props = { params: Promise<{ token: string }> };

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-3">
      <dt className="text-xs text-[var(--pro-muted)]">{label}</dt>
      <dd className="mt-0.5 text-base font-bold break-words">{value}</dd>
    </div>
  );
}

export default async function OfferPage({ params }: Props) {
  const { token } = await params;
  if (!/^[\w-]{20,40}$/.test(token)) notFound();
  const row = await loadOfferByToken(token);
  if (!row) notFound();

  const { offer, request, pro } = row;
  const job = offerView(request);
  const open = requestIsOpenForOffers(request);
  const mine = request.proId === pro.id;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-4 px-4 py-6 md:py-10">
      <header>
        <p className="pro-eyebrow">
          {job.urgent ? "Skubus darbas" : "Darbo pasiūlymas"} · {job.code}
        </p>
        <h1 className="font-heading mt-1 text-[28px] leading-tight font-bold tracking-[-0.02em] md:text-4xl">
          {job.category}
        </h1>
        <p className="mt-1 text-base text-[var(--pro-muted)]">
          {pro.name.split(" ")[0]}, ar imtumėte šį darbą?
        </p>
      </header>

      <section className="pro-card">
        <dl className="divide-y divide-[var(--pro-line)]">
          {job.problems && (
            <Row label="Ką reikia padaryti" value={job.problems} />
          )}
          <Row label="Vieta" value={job.area} />
          <Row label="Kada" value={job.when} />
          {job.price && <Row label="Orientacinė kaina" value={job.price} />}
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

      {mine ? (
        <p className="rounded-3xl bg-[var(--pro-lime)] p-5 text-lg font-bold text-[var(--pro-lime-ink)]">
          Šis darbas jūsų. Adresą ir kliento telefoną rasite darbastalyje.
        </p>
      ) : !open ? (
        <p className="pro-card text-base font-semibold">
          Šis darbas jau nebeaktualus: jį paėmė kitas meistras arba klientas
          atšaukė. Ačiū, kad pažiūrėjote.
        </p>
      ) : offer.status === "accepted" ? (
        <section className="rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)]">
          <p className="flex items-center gap-2 text-lg font-bold">
            <Check aria-hidden className="size-6" />
            Pažymėjome, kad norite šio darbo
          </p>
          <p className="mt-1 text-[15px] font-semibold">
            Netrukus paskambinsime numeriu {pro.phone} ir suderinsime laiką.
            Tada gausite kliento adresą ir telefoną.
          </p>
        </section>
      ) : (
        <form action={answerOfferAction} className="grid grid-cols-2 gap-3">
          <input type="hidden" name="token" value={token} />
          <SubmitButton
            name="answer"
            value="accepted"
            className="pro-btn pro-btn-primary col-span-2 min-h-14 text-base"
          >
            <Check aria-hidden className="size-5" />
            Imu šį darbą
          </SubmitButton>
          {offer.status === "declined" ? (
            <p className="col-span-2 text-center text-sm text-[var(--pro-muted)]">
              Pažymėjote, kad netinka. Persigalvojote? Dar galite paimti.
            </p>
          ) : (
            <SubmitButton
              name="answer"
              value="declined"
              className="pro-btn col-span-2"
            >
              <X aria-hidden className="size-4" />
              Netinka
            </SubmitButton>
          )}
        </form>
      )}

      <p className="text-sm text-[var(--pro-muted)]">
        Kliento adresą ir telefoną parodome tik patvirtinus vizitą. Pirmus tris
        mėnesius jokio mokesčio neimame.
      </p>

      <footer className="mt-auto flex items-center justify-between gap-3 pt-6 text-sm text-[var(--pro-muted)]">
        <Link
          href="/darbastalis"
          className="pro-link rounded-lg font-semibold underline"
        >
          Atidaryti darbastalį
        </Link>
        <Link
          href="/"
          className="pro-link rounded-lg"
          aria-label="Atvažiuoja.lt"
        >
          <Logo onDark />
        </Link>
      </footer>
    </main>
  );
}
