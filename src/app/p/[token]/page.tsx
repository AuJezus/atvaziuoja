import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { trackLead, trackPro } from "@/lib/server-analytics";
import { Check, X } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { SubmitButton } from "@/components/pro/pending";
import {
  answerOfferAction,
  openDashboardFromOfferAction,
} from "@/lib/pro/offer-actions";
import { loadLeadOfferByToken } from "@/lib/pro/lead-offers";
import {
  loadOfferByToken,
  offerView,
  requestIsOpenForOffers,
} from "@/lib/pro/offers";

import {
  arrivalTimeOf,
  arrivalTimes,
  visitWishLt,
} from "@/lib/pro/customer-offer-texts";
import { closeoutSummary } from "@/lib/closeout/service";
import { formatEuro, serverNow, todayKey } from "@/lib/pro/time";
import { ArrivalSelect } from "./arrival-select";
import { CloseoutForm } from "./closeout-form";
import { VisitChangeForm } from "./visit-change-form";
import { pendingVisitChange } from "@/lib/pro/visit-changes";
import { visitChangeWhen } from "@/lib/pro/visit-change-texts";
import { LeadOffer } from "./lead-offer";
import { OfferDetails } from "./offer-details";

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ klaida?: string }>;
};

/** Link previews and mail scanners open the page too; count people only. */
async function trackOfferView(record: () => void) {
  const agent = (await headers()).get("user-agent") ?? "";
  if (!agent || /bot|crawl|spider|preview|scan|fetch|curl|monitor/i.test(agent))
    return;
  record();
}

export default async function OfferPage({ params, searchParams }: Props) {
  const { token } = await params;
  const { klaida } = await searchParams;
  if (!/^[\w-]{10,40}$/.test(token)) notFound();
  const row = await loadOfferByToken(token);
  if (!row) {
    // Not a signed-up fixer's link: maybe one we texted to an unsigned fixer.
    const lead = await loadLeadOfferByToken(token);
    if (!lead) notFound();
    await trackOfferView(() =>
      trackLead(lead.lead.id, "offer_viewed", {
        kind: "lead",
        status: lead.offer.status,
        request_id: lead.request.id,
        category: lead.request.category,
      }),
    );
    return <LeadOffer token={token} row={lead} />;
  }

  const { offer, request, pro } = row;
  const job = offerView(request);
  const open = requestIsOpenForOffers(request);
  const mine = request.proId === pro.id;
  const after = mine ? await closeoutSummary(request) : null;
  // The question appears once the visit has started, not before.
  const visitStarted =
    after !== null && (after.visitAt === null || serverNow() >= after.visitAt);
  const asked =
    mine && request.status === "confirmed"
      ? await pendingVisitChange(request)
      : null;
  const offeredPrice = offer.quote?.match(/^(\d+(?:[.,]\d{1,2})?)\s*€?$/)?.[1];
  await trackOfferView(() =>
    trackPro(pro, "offer_viewed", {
      kind: "pro",
      status: offer.status,
      open,
      request_id: request.id,
      category: request.category,
    }),
  );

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

      <OfferDetails job={job} />

      {mine && request.status === "done" ? (
        <section className="rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)]">
          <p className="flex items-center gap-2 text-lg font-bold">
            <Check aria-hidden className="size-6" />
            Darbas užbaigtas. Ačiū!
          </p>
          <p className="mt-1 text-[15px] font-semibold">
            {after?.closeout?.finalPrice != null
              ? `Jūsų nurodyta suma: ${formatEuro(after.closeout.finalPrice)}.`
              : "Sumos nenurodėte."}{" "}
            Kliento paprašėme jus įvertinti.
          </p>
          {after?.review && !after.review.hidden && (
            <p className="mt-3 text-[15px] font-bold">
              Kliento įvertinimas: {"★".repeat(after.review.rating)}
              {"☆".repeat(5 - after.review.rating)}
              {after.review.text ? ` „${after.review.text}“` : ""}
            </p>
          )}
          <form action={openDashboardFromOfferAction} className="mt-3">
            <input type="hidden" name="token" value={token} />
            <SubmitButton className="pro-btn min-h-12 w-full text-base">
              Atidaryti paskyrą
            </SubmitButton>
          </form>
        </section>
      ) : mine && request.status === "cancelled" ? (
        <p className="pro-card text-base font-semibold">
          Šis darbas atšauktas. Ačiū, kad pranešėte.
        </p>
      ) : mine ? (
        <>
          <section className="rounded-3xl bg-[var(--pro-lime)] p-5 text-[var(--pro-lime-ink)]">
            <p className="flex items-center gap-2 text-lg font-bold">
              <Check aria-hidden className="size-6" />
              Klientas sutiko. Šis darbas jūsų.
            </p>
            <p className="mt-1 text-[15px] font-semibold">
              Adresą, kliento telefoną ir visas detales rasite paskyroje.
            </p>
            <form action={openDashboardFromOfferAction} className="mt-3">
              <input type="hidden" name="token" value={token} />
              <SubmitButton className="pro-btn min-h-12 w-full text-base">
                Atidaryti darbą paskyroje
              </SubmitButton>
            </form>
          </section>
          {request.status === "confirmed" && !visitStarted && (
            <VisitChangeForm
              token={token}
              today={todayKey()}
              agreed={request.arrivalWindow}
              asked={
                asked ? visitChangeWhen(asked.day, asked.time, "lt") : null
              }
              error={klaida === "laikas"}
            />
          )}
          {visitStarted && (
            <CloseoutForm
              token={token}
              defaultPrice={offeredPrice ?? ""}
              today={todayKey()}
              error={
                klaida === "kaina" ? "price" : klaida === "diena" ? "day" : null
              }
            />
          )}
        </>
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
            {offer.customerAnswer === "retime"
              ? `Klientas prašo kito laiko: ${visitWishLt(request)}. Pasirinkite, kada galėtumėte atvykti, ir pasiūlymą nusiųsime jam iš naujo.`
              : offer.customerAnswer === "declined"
                ? "Klientas šį kartą pasirinko kitaip. Ačiū, kad atsiliepėte: apie kitus darbus pranešime."
                : offer.customerSentAt
                  ? `Jūsų pasiūlymą nusiuntėme klientui. Kai tik jis sutiks, gausite SMS numeriu ${pro.phone}, o darbas su adresu ir kliento telefonu atsiras jūsų paskyroje.`
                  : `Netrukus paskambinsime numeriu ${pro.phone} ir suderinsime laiką. Tada gausite kliento adresą ir telefoną.`}
          </p>
          {offer.quote && (
            <p className="mt-3 text-[15px] font-bold">
              Jūsų kaina: {offer.quote}
            </p>
          )}
          {offer.customerAnswer !== "retime" &&
            arrivalTimeOf(offer.visitWindow) && (
              <p className="mt-1 text-[15px] font-bold">
                Jūsų atvykimo laikas: {arrivalTimeOf(offer.visitWindow)}
              </p>
            )}
          <form
            action={answerOfferAction}
            className="mt-3 flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="token" value={token} />
            <div className="min-w-40 flex-1">
              <label
                htmlFor="quote"
                className="pro-label"
                style={{ color: "var(--pro-lime-ink)" }}
              >
                {offer.quote ? "Pakeisti kainą" : "Jūsų kaina už šį darbą"}
              </label>
              <input
                id="quote"
                name="quote"
                className="pro-input"
                maxLength={60}
                autoComplete="off"
                placeholder="Pvz. 50 € arba 40–60 €"
              />
            </div>
            {(!offer.customerAnswer || offer.customerAnswer === "retime") && (
              <div className="min-w-40 flex-1">
                <ArrivalSelect
                  times={arrivalTimes(request)}
                  wish={job.when}
                  required={false}
                  mustPick={offer.customerAnswer === "retime"}
                  labelStyle={{ color: "var(--pro-lime-ink)" }}
                />
              </div>
            )}
            <SubmitButton name="answer" value="accepted" className="pro-btn">
              Išsaugoti
            </SubmitButton>
          </form>
        </section>
      ) : (
        <form action={answerOfferAction} className="grid grid-cols-2 gap-3">
          <input type="hidden" name="token" value={token} />
          <div className="col-span-2">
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
          <div className="col-span-2">
            <ArrivalSelect times={arrivalTimes(request)} wish={job.when} />
          </div>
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
              formNoValidate
            >
              <X aria-hidden className="size-4" />
              Netinka
            </SubmitButton>
          )}
        </form>
      )}

      <p className="text-sm text-[var(--pro-muted)]">
        Kliento adresą ir telefoną parodome tik klientui sutikus. Pirmus tris
        mėnesius jokio mokesčio neimame.
      </p>

      <footer className="mt-auto flex items-center justify-between gap-3 pt-6 text-sm text-[var(--pro-muted)]">
        <form action={openDashboardFromOfferAction}>
          <input type="hidden" name="token" value={token} />
          <button
            type="submit"
            className="pro-link cursor-pointer rounded-lg font-semibold underline"
          >
            Atidaryti paskyrą
          </button>
        </form>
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
