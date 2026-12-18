import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  proOffers,
  pros,
  requests,
  type Pro,
  type ProOffer,
  type Request,
} from "@/db/schema";
import { fixerIsOn, isTestPro } from "@/lib/admin-rules";
import { confirmVisit } from "@/lib/admin-service";
import {
  notifyCustomerOffer,
  notifyOpsCustomerAnswer,
  notifyOpsCustomerOffer,
  notifyOpsOtherTime,
  notifyProOtherTime,
} from "@/lib/notifications";
import { timeWindows } from "@/config/catalog";
import {
  customerLocaleOf,
  outsideWish,
  visitWhen,
  visitWishLt,
} from "@/lib/pro/customer-offer-texts";
import { releaseDeclinedFixer } from "@/lib/pro/offer-release";
import { offerUrl, requestIsOpenForOffers } from "@/lib/pro/offers";
import { addDays, dayKey, isDayKey } from "@/lib/pro/time";
import { trackRequest } from "@/lib/server-analytics";

/**
 * The customer's side of a job offer. A fixer who says yes is passed on to
 * the customer, who accepts or declines on their status page. Accepting
 * confirms the visit: the fixer is told and the job lands in their account.
 */

/** The customer's status page shows the offers, so it must not be stale. */
function refreshPages(requestId: string) {
  try {
    revalidatePath("/[locale]/uzklausa/[code]", "page");
    revalidatePath(`/admin/${requestId}`);
    revalidatePath("/paskyra", "layout");
  } catch {
    // Outside a request (a script, a test) there is nothing to refresh.
  }
}

/** A customer is messaged about this many offers; later ones only show. */
export const CUSTOMER_OFFER_MESSAGES = 5;

type Row = { offer: ProOffer; pro: Pro; request: Request };

/** Why an offer may not go to the customer, or null when it may. */
export function customerOfferProblem({ offer, pro, request }: Row) {
  if (offer.status !== "accepted") return "The fixer has not said yes.";
  if (!requestIsOpenForOffers(request))
    return "The request is closed or already has a confirmed fixer.";
  if (request.aiTriage?.spamLikely) return "The request looks like spam.";
  if (isTestPro(pro)) return "This is a test fixer.";
  if (!fixerIsOn(pro.status)) return "The fixer is paused or rejected.";
  return null;
}

/** Offers the customer can still answer. */
export function isOpenCustomerOffer(row: Row) {
  return (
    Boolean(row.offer.customerSentAt) &&
    !row.offer.customerAnswer &&
    customerOfferProblem(row) === null
  );
}

async function loadRow(requestId: string, proId: string) {
  const [row] = await db
    .select({ offer: proOffers, pro: pros, request: requests })
    .from(proOffers)
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .innerJoin(requests, eq(requests.id, proOffers.requestId))
    .where(and(eq(proOffers.requestId, requestId), eq(proOffers.proId, proId)))
    .limit(1);
  return row ?? null;
}

/** The automatic hand-over can be switched off with CUSTOMER_OFFERS_AUTO=off. */
export function customerOffersAreAutomatic() {
  return process.env.CUSTOMER_OFFERS_AUTO?.trim().toLowerCase() !== "off";
}

export type SendOfferResult =
  | { sent: true; email: boolean; sms: boolean; visitWindow: string }
  | { sent: false; reason: string };

/**
 * Shows a fixer's accepted offer to the customer and messages them about it
 * by SMS and email. Every new offer is texted, the later ones worded as "one
 * more fixer answered", because an email alone is easily missed.
 * `again` re-sends an offer the customer already has (a changed price), by
 * email only.
 */
export async function sendOfferToCustomer(input: {
  requestId: string;
  proId: string;
  /** Overrides the visit time taken from the customer's wish. */
  visitWindow?: string;
  again?: boolean;
}): Promise<SendOfferResult> {
  const row = await loadRow(input.requestId, input.proId);
  if (!row) return { sent: false, reason: "This fixer has no offer here." };
  const problem = customerOfferProblem(row);
  if (problem) return { sent: false, reason: problem };
  const { offer, pro, request } = row;
  if (offer.customerAnswer === "declined") {
    return { sent: false, reason: "The customer already declined this offer." };
  }
  if (offer.customerSentAt && !input.again) {
    return { sent: false, reason: "The customer already has this offer." };
  }

  const shown = await db
    .select({ id: proOffers.id })
    .from(proOffers)
    .where(
      and(
        eq(proOffers.requestId, request.id),
        isNotNull(proOffers.customerSentAt),
      ),
    );
  const others = shown.filter((entry) => entry.id !== offer.id).length;
  const visitWindow =
    input.visitWindow?.trim() ||
    offer.visitWindow ||
    visitWhen(request, customerLocaleOf(request.locale));

  await db
    .update(proOffers)
    .set({ customerSentAt: new Date(), visitWindow })
    .where(eq(proOffers.id, offer.id));
  if (request.status === "new") {
    await db
      .update(requests)
      .set({ status: "reviewing", updatedAt: new Date() })
      .where(eq(requests.id, request.id));
  }

  let delivered = { email: false, sms: false };
  if (others < CUSTOMER_OFFER_MESSAGES) {
    delivered = await notifyCustomerOffer(
      request,
      { who: pro.name, when: visitWindow, quote: offer.quote },
      { sms: !offer.customerSentAt, another: others > 0 },
    );
  }
  trackRequest(request, "customer_offer_sent", {
    with_price: Boolean(offer.quote),
    offers_before: others,
    email: delivered.email,
    sms: delivered.sms,
  });
  try {
    await notifyOpsCustomerOffer(pro, request, offer.quote, delivered);
  } catch (error) {
    console.error("notifyOpsCustomerOffer failed", error);
  }
  refreshPages(request.id);
  return { sent: true, ...delivered, visitWindow };
}

/**
 * Called when a fixer says yes or changes their price: passes the offer on
 * to the customer without anyone's tap. Never throws.
 */
export async function autoOfferToCustomer(
  requestId: string,
  proId: string,
  options: { priceChanged?: boolean } = {},
) {
  if (!customerOffersAreAutomatic()) return null;
  try {
    return await sendOfferToCustomer({
      requestId,
      proId,
      again: options.priceChanged,
    });
  } catch (error) {
    console.error("autoOfferToCustomer failed", error);
    return null;
  }
}

/** The offers a customer sees on their status page, oldest first. */
export async function loadCustomerOffers(request: Request) {
  if (!requestIsOpenForOffers(request)) return [];
  const rows = await db
    .select({ offer: proOffers, pro: pros })
    .from(proOffers)
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .where(
      and(
        eq(proOffers.requestId, request.id),
        isNotNull(proOffers.customerSentAt),
        isNull(proOffers.customerAnswer),
      ),
    )
    .orderBy(proOffers.customerSentAt);
  return rows
    .filter((row) => isOpenCustomerOffer({ ...row, request }))
    .map(({ offer, pro }) => ({
      id: offer.id,
      who: pro.name,
      when:
        offer.visitWindow ??
        visitWhen(request, customerLocaleOf(request.locale)),
      quote: offer.quote,
      outside: outsideWish(request, offer.visitWindow),
    }));
}

export type CustomerAnswerError =
  | "notFound"
  | "offerGone"
  | "saveFailed"
  | "badTime";

/** True while a fixer is choosing a new hour the customer asked for. */
export async function customerAwaitsNewTime(request: Request) {
  if (!requestIsOpenForOffers(request)) return false;
  const [row] = await db
    .select({ id: proOffers.id })
    .from(proOffers)
    .where(
      and(
        eq(proOffers.requestId, request.id),
        eq(proOffers.customerAnswer, "retime"),
        eq(proOffers.status, "accepted"),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** The parts of the day a customer can ask for instead of the offered time. */
const RETIME_WINDOWS = [
  "rytas",
  "priespietis",
  "popiet",
  "pavakarys",
  "betkada",
];

/**
 * "Another time suits me better" on the customer's status page: their wish
 * (day and part of the day) replaces the old one, and every fixer whose
 * offer they were shown is asked by SMS to pick a new hour inside it.
 */
export async function askOtherTime(
  publicCode: string,
  offerId: string,
  wish: { date: string; window: string },
): Promise<{ ok: true } | { error: CustomerAnswerError }> {
  const row = await loadForAnswer(publicCode, offerId);
  if (!row) return { error: "notFound" };
  if (!isOpenCustomerOffer(row)) return { error: "offerGone" };
  const window = timeWindows.find((entry) => entry.id === wish.window);
  if (
    !window ||
    !RETIME_WINDOWS.includes(window.id) ||
    !isDayKey(wish.date) ||
    wish.date < dayKey(Date.now()) ||
    wish.date > addDays(dayKey(Date.now()), 90)
  ) {
    return { error: "badTime" };
  }

  const [request] = await db
    .update(requests)
    .set({
      preferredDate: wish.date,
      preferredTimeWindow: window.id,
      timeFrom: window.from,
      timeTo: window.to,
      updatedAt: new Date(),
    })
    .where(eq(requests.id, row.request.id))
    .returning();

  // The old hours no longer hold for any fixer the customer was shown.
  const shown = await db
    .select({ offer: proOffers, pro: pros })
    .from(proOffers)
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .where(
      and(
        eq(proOffers.requestId, request.id),
        isNotNull(proOffers.customerSentAt),
        isNull(proOffers.customerAnswer),
      ),
    );
  const asked = shown.filter((entry) =>
    isOpenCustomerOffer({ ...entry, request }),
  );
  for (const { offer } of asked) {
    await db
      .update(proOffers)
      .set({ customerAnswer: "retime", customerAnsweredAt: new Date() })
      .where(eq(proOffers.id, offer.id));
  }
  const when = visitWishLt(request);
  let texted = 0;
  for (const { offer, pro } of asked) {
    try {
      if (await notifyProOtherTime(pro, when, offerUrl(offer.token))) {
        texted += 1;
      }
    } catch (error) {
      console.error("notifyProOtherTime failed", error);
    }
  }
  trackRequest(request, "customer_asked_other_time", {
    window: window.id,
    fixers: asked.length,
    texted,
  });
  try {
    await notifyOpsOtherTime(
      request,
      when,
      asked.map((entry) => entry.pro.name),
      texted,
    );
  } catch (error) {
    console.error("notifyOpsOtherTime failed", error);
  }
  refreshPages(request.id);
  return { ok: true };
}

async function loadForAnswer(publicCode: string, offerId: string) {
  const [row] = await db
    .select({ offer: proOffers, pro: pros, request: requests })
    .from(proOffers)
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .innerJoin(requests, eq(requests.id, proOffers.requestId))
    .where(and(eq(proOffers.id, offerId), eq(requests.publicCode, publicCode)))
    .limit(1);
  return row ?? null;
}

/**
 * The customer's answer from their status page. Yes books the visit with
 * that fixer; no leaves the request open for other fixers.
 */
export async function answerCustomerOffer(
  publicCode: string,
  offerId: string,
  accepted: boolean,
): Promise<{ ok: true } | { error: CustomerAnswerError }> {
  const row = await loadForAnswer(publicCode, offerId);
  if (!row) return { error: "notFound" };
  if (!isOpenCustomerOffer(row)) return { error: "offerGone" };
  const { offer, pro, request } = row;

  // Only one answer counts, even when the button is tapped twice.
  const [answered] = await db
    .update(proOffers)
    .set({
      customerAnswer: accepted ? "accepted" : "declined",
      customerAnsweredAt: new Date(),
    })
    .where(and(eq(proOffers.id, offer.id), isNull(proOffers.customerAnswer)))
    .returning();
  if (!answered) return { error: "offerGone" };

  let fixerTold: { sms: boolean; email: boolean } | null = null;
  // A fixer the customer turned down is told, so they stop waiting.
  if (!accepted) await releaseDeclinedFixer(request, pro);
  if (accepted) {
    try {
      const result = await confirmVisit({
        ref: request.id,
        proId: pro.id,
        arrivalWindow:
          offer.visitWindow ??
          visitWhen(request, customerLocaleOf(request.locale)),
      });
      fixerTold = result.fixerTold;
    } catch (error) {
      console.error("answerCustomerOffer: confirmVisit failed", error);
      await db
        .update(proOffers)
        .set({ customerAnswer: null, customerAnsweredAt: null })
        .where(eq(proOffers.id, offer.id));
      return { error: "saveFailed" };
    }
  }
  trackRequest(request, "customer_offer_answered", {
    answer: accepted ? "accepted" : "declined",
    with_price: Boolean(offer.quote),
    minutes_to_answer: offer.customerSentAt
      ? Math.round((Date.now() - offer.customerSentAt.getTime()) / 60_000)
      : null,
  });
  try {
    await notifyOpsCustomerAnswer(
      pro,
      request,
      accepted,
      offer.quote,
      fixerTold,
    );
  } catch (error) {
    console.error("notifyOpsCustomerAnswer failed", error);
  }
  refreshPages(request.id);
  return { ok: true };
}
