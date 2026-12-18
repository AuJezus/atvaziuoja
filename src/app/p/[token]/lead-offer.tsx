import Link from "next/link";
import { Check, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SubmitButton } from "@/components/pro/pending";
import { answerLeadOfferAction } from "@/lib/pro/lead-offer-actions";
import type { loadLeadOfferByToken } from "@/lib/pro/lead-offers";
import { offerView, requestIsOpenForOffers } from "@/lib/pro/offers";
import { arrivalTimes } from "@/lib/pro/customer-offer-texts";
import { ArrivalSelect } from "./arrival-select";
import { OfferDetails } from "./offer-details";

type Row = NonNullable<Awaited<ReturnType<typeof loadLeadOfferByToken>>>;

const NEXT_STEPS = [
  "Jūsų kainą ir atvykimo laiką iškart nusiunčiame klientui.",
  "Klientui sutikus gaunate SMS su jo adresu ir telefonu.",
  "Atvykstate, padarote darbą ir dėl visko tariatės su klientu tiesiogiai.",
];

/** A job offer opened from an SMS by a fixer who has not signed up. */
export function LeadOffer({ token, row }: { token: string; row: Row }) {
  const { offer, request, lead } = row;
  const job = offerView(request);
  const open = requestIsOpenForOffers(request);
  const stopped = lead.status === "stopped";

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
          Atvažiuoja.lt klientas Vilniuje ieško meistro. Ar imtumėte šį darbą?
        </p>
      </header>

      <OfferDetails job={job} />

      {!open ? (
        <p className="pro-card text-base font-semibold">
          Šis darbas jau nebeaktualus: jį paėmė kitas meistras arba klientas
          atšaukė. Ačiū, kad pažiūrėjote.
        </p>
      ) : (
        <form action={answerLeadOfferAction} className="grid gap-3">
          <input type="hidden" name="token" value={token} />
          <div>
            <label htmlFor="quote" className="pro-label">
              Jūsų kaina už šį darbą
            </label>
            <input
              id="quote"
              name="quote"
              className="pro-input"
              maxLength={60}
              autoComplete="off"
              placeholder="Pvz. 50 € arba 40–60 €"
            />
            <p className="mt-1.5 text-sm text-[var(--pro-muted)]">
              Kainą nustatote jūs. Jei ją pasakysite tik apžiūrėję darbą,
              palikite tuščią.
            </p>
          </div>
          <ArrivalSelect times={arrivalTimes(request)} wish={job.when} />
          <SubmitButton
            name="answer"
            value="accepted"
            className="pro-btn pro-btn-primary min-h-14 text-base"
          >
            <Check aria-hidden className="size-5" />
            Imu šį darbą
          </SubmitButton>
          {offer.status === "declined" ? (
            <p className="text-center text-sm text-[var(--pro-muted)]">
              Pažymėjote, kad netinka. Persigalvojote? Dar galite paimti.
            </p>
          ) : (
            <SubmitButton
              name="answer"
              value="declined"
              className="pro-btn"
              formNoValidate
            >
              <X aria-hidden className="size-4" />
              Šis netinka
            </SubmitButton>
          )}
          <p className="text-sm text-[var(--pro-muted)]">
            Paspaudę „Imu šį darbą“ sutinkate, kad paskambintume numeriu{" "}
            {lead.phone} ir siųstume jums kitus darbo pasiūlymus. Nieko
            nekainuoja: pirmus tris mėnesius jokio mokesčio neimame.
          </p>
        </form>
      )}

      {open && (
        <section className="pro-card">
          <h2 className="text-sm font-bold">Kas bus, jei paimsite</h2>
          <ol className="mt-2 grid gap-2.5">
            {NEXT_STEPS.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--pro-raised)] text-xs font-bold">
                  {index + 1}
                </span>
                <span className="text-[var(--pro-muted)]">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="pro-card">
        <h2 className="text-sm font-bold">Kodėl gavote šią žinutę?</h2>
        <p className="mt-1 text-sm text-[var(--pro-muted)]">
          Jūsų numerį radome viešame jūsų paslaugų skelbime. Rašome tik tada,
          kai klientui reikia jūsų srities meistro.
        </p>
        {stopped ? (
          <p className="mt-3 text-sm font-semibold">
            Daugiau žinučių nebesiųsime.
          </p>
        ) : (
          <form action={answerLeadOfferAction} className="mt-3">
            <input type="hidden" name="token" value={token} />
            <SubmitButton
              name="answer"
              value="stop"
              className="pro-link text-sm font-semibold underline"
            >
              Daugiau man neberašykite
            </SubmitButton>
          </form>
        )}
      </section>

      <footer className="mt-auto flex items-center justify-between gap-3 pt-6 text-sm text-[var(--pro-muted)]">
        <Link
          href="/meistrams"
          className="pro-link rounded-lg font-semibold underline"
        >
          Kas yra Atvažiuoja.lt?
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
