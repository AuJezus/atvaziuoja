import { and, desc, eq, gte } from "drizzle-orm";
import { nanoid } from "nanoid";
import {
  getCategory,
  getProblemLabels,
  timeWindows,
  urgencyOptions,
} from "@/config/catalog";
import { getRequiredFacts } from "@/config/job-questions";
import { proAreaLabel } from "@/config/pro-options";
import { db } from "@/db";
import {
  proOffers,
  pros,
  requests,
  type Pro,
  type ProOffer,
  type Request,
} from "@/db/schema";
import { priorityOf, rankPros } from "@/lib/admin-queue";
import { fixerIsOn, isClosed, isTestPro } from "@/lib/admin-rules";
import { getAppUrl } from "@/lib/app-url";
import { notifyProOffer, sendLeadOfferSms } from "@/lib/notifications";
import { claimMark, ONCE } from "@/lib/ops-marks";
import { fixerSmsTime } from "@/lib/pro/customer-offer-texts";
import { trackPro } from "@/lib/server-analytics";

/** How many fixers hear about one request. */
export const OFFERS_PER_REQUEST = 5;

/**
 * What a fixer may know before the visit is confirmed: the job, the part of
 * town and the wished time. No name, phone, street or door code.
 */
export type OfferView = {
  code: string;
  category: string;
  problems: string;
  description: string | null;
  /** The interview's Lithuanian brief, written for the fixer. */
  summary: string | null;
  /** The customer's interview answers, labelled in Lithuanian. */
  facts: { label: string; value: string }[];
  /** Photos the customer attached (inline data URLs). */
  photos: string[];
  area: string;
  when: string;
  urgent: boolean;
  price: string | null;
};

/**
 * Interview answers as the fixer should read them. Labels are stored in the
 * customer's language, so the Lithuanian originals are looked up by key.
 */
function offerFacts(request: Request) {
  const source = new Map(
    getRequiredFacts(request.category, request.problems ?? []).map((fact) => [
      fact.id,
      fact.label,
    ]),
  );
  return (request.aiFacts ?? [])
    .filter((fact) => fact.value?.trim())
    .slice(0, 20)
    .map((fact) => ({
      label: (source.get(fact.key) ?? fact.label).slice(0, 160),
      value: fact.value.trim().slice(0, 300),
    }));
}

export function offerView(request: Request): OfferView {
  const window = timeWindows.find(
    (entry) => entry.id === request.preferredTimeWindow,
  );
  const time =
    request.timeFrom && request.timeTo
      ? `${request.timeFrom}–${request.timeTo}`
      : window && window.id !== "custom"
        ? window.label
        : null;
  const urgency =
    urgencyOptions.find((entry) => entry.id === request.urgency)?.label ??
    request.urgency;
  // Same order as the request form, so this is the range the customer saw.
  const from = request.aiPriceFrom ?? request.estimatedPriceFrom;
  const to = request.aiPriceTo ?? request.estimatedPriceTo;
  return {
    code: request.publicCode,
    category: getCategory(request.category)?.label ?? request.category,
    problems: getProblemLabels(request.category, request.problems).join(", "),
    description: request.description?.trim().slice(0, 600) || null,
    summary: request.aiSummaryLt?.trim().slice(0, 800) || null,
    facts: offerFacts(request),
    photos: (request.imageUrls ?? []).slice(0, 5),
    area: request.aiTriage?.areaId
      ? `${proAreaLabel(request.aiTriage.areaId)}, ${request.city}`
      : request.city,
    when: [request.preferredDate, time].filter(Boolean).join(", ") || urgency,
    urgent: request.urgency === "skubu",
    price:
      from != null && to != null
        ? `${Math.round(from)}–${Math.round(to)} €`
        : null,
  };
}

/**
 * The fixer's own price as typed on the offer page: short free text, because
 * real answers look like "50", "40-60" or "nuo 35 €, medžiagos atskirai".
 * A bare number or range gets the euro sign.
 */
export function cleanQuote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/\s+/g, " ").trim().slice(0, 60).trim();
  if (!text) return null;
  return /^\d+([.,]\d+)?(\s?[-–]\s?\d+([.,]\d+)?)?$/.test(text)
    ? `${text} €`
    : text;
}

/** A request can still be taken while nobody is booked and it is not closed. */
export function requestIsOpenForOffers(request: Request) {
  return !isClosed(request.status) && request.status !== "confirmed";
}

/**
 * Fixers who hear about the job: same trade and switched on.
 */
export function pickProsForOffer(
  all: Pro[],
  request: Request,
  /** Fixers who already have this request: the next best are picked. */
  already: ReadonlySet<string> = new Set(),
) {
  const eligible = all.filter(
    (pro) => fixerIsOn(pro.status) && !isTestPro(pro) && !already.has(pro.id),
  );
  return rankPros(eligible, {
    category: request.category,
    areaId: request.aiTriage?.areaId ?? null,
    urgent: priorityOf(request) === "urgent",
  })
    .filter((entry) => entry.tradeMatch && entry.score > 0)
    .slice(0, OFFERS_PER_REQUEST)
    .map((entry) => entry.pro);
}

/**
 * Sends a new request to the best matching signed-up fixers: by SMS, and by
 * email too when they gave one. A fixer is offered a request once: calling
 * again reaches the next best fixers who have not heard of it yet.
 */
export async function offerRequestToPros(request: Request) {
  if (request.aiTriage?.spamLikely || !requestIsOpenForOffers(request)) {
    return [];
  }
  const all = await db.select().from(pros);
  // A later round goes to the next fixers down the list, not to nobody.
  const already = new Set(
    (
      await db
        .select({ proId: proOffers.proId })
        .from(proOffers)
        .where(eq(proOffers.requestId, request.id))
    ).map((row) => row.proId),
  );
  const chosen = pickProsForOffer(all, request, already);
  const view = offerView(request);
  const sent: ProOffer[] = [];

  for (const pro of chosen) {
    const [offer] = await db
      .insert(proOffers)
      .values({
        id: nanoid(12),
        requestId: request.id,
        proId: pro.id,
        token: nanoid(28),
      })
      .onConflictDoNothing()
      .returning();
    if (!offer) continue;
    const emailed = await notifyProOffer(pro, view, offerUrl(offer.token));
    if (emailed) {
      await db
        .update(proOffers)
        .set({ emailed: true })
        .where(eq(proOffers.id, offer.id));
    }
    // Every fixer is texted as well, with or without an email: texts get
    // answers where emails often do not. Held until the morning at night.
    let texted = false;
    try {
      const { leadSmsText } = await import("@/lib/pro/lead-offers");
      texted = await sendLeadOfferSms(
        pro.phone,
        leadSmsText(view, offerUrl(offer.token)),
        fixerSmsTime(Date.now()),
      );
    } catch (error) {
      console.error("offer SMS to a fixer failed", error);
    }
    trackPro(pro, "offer_sent", {
      channel: emailed && texted ? "email+sms" : emailed ? "email" : "sms",
      delivered: emailed || texted,
      request_id: request.id,
      category: request.category,
    });
    sent.push({ ...offer, emailed });
  }
  return sent;
}

/** A fixer who has not answered an offer is reminded once, this long after. */
export const OFFER_REMINDER_AFTER_MS = 30 * 60_000;
/** An offer older than this is left alone: the moment has passed. */
export const OFFER_REMINDER_MAX_AGE_MS = 24 * 3_600_000;

/** The reminder, one plain SMS segment like the offer itself. */
export function offerReminderText(job: string, link: string) {
  const head = "Atvaziuoja.lt: primename, klientas dar laukia (";
  const tail = `). Imsite ar netinka? ${link.replace(/^https?:\/\//, "")}`;
  const room = 160 - head.length - tail.length;
  const plain = job
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "")
    .trim();
  const shown =
    plain.length <= room ? plain : `${plain.slice(0, Math.max(0, room - 2))}..`;
  return `${head}${shown}${tail}`;
}

/**
 * Whether an unanswered offer is due its one reminder now: half an hour
 * after the fixer really got the first text (a night offer waits for the
 * morning), never at night, never for an old offer.
 */
export function offerReminderDue(createdAt: number, now: number) {
  const firstTextAt = fixerSmsTime(createdAt)?.getTime() ?? createdAt;
  return (
    now - firstTextAt >= OFFER_REMINDER_AFTER_MS &&
    now - createdAt <= OFFER_REMINDER_MAX_AGE_MS &&
    fixerSmsTime(now) === undefined
  );
}

/**
 * One reminder text to each signed-up fixer who was offered a job and has
 * not answered. Skipped once any fixer said yes (the customer has an offer),
 * when the request is closed or booked, and while texts are paused. Each
 * offer is reminded at most once, whoever runs this and however often.
 */
export async function remindUnansweredOffers(now = Date.now()) {
  if (process.env.OFFER_REMINDERS?.trim() === "off") return 0;
  const { textsPaused } = await import("@/lib/sms-pause");
  if (await textsPaused()) return 0;
  const rows = await db
    .select({ offer: proOffers, request: requests, pro: pros })
    .from(proOffers)
    .innerJoin(requests, eq(requests.id, proOffers.requestId))
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .where(
      and(
        eq(proOffers.status, "sent"),
        gte(proOffers.createdAt, new Date(now - OFFER_REMINDER_MAX_AGE_MS)),
      ),
    );
  const taken = new Set(
    (
      await db
        .selectDistinct({ requestId: proOffers.requestId })
        .from(proOffers)
        .where(eq(proOffers.status, "accepted"))
    ).map((row) => row.requestId),
  );
  let sent = 0;
  for (const { offer, request, pro } of rows) {
    if (
      !offerReminderDue(offer.createdAt.getTime(), now) ||
      taken.has(request.id) ||
      request.aiTriage?.spamLikely ||
      !requestIsOpenForOffers(request) ||
      !fixerIsOn(pro.status) ||
      isTestPro(pro)
    ) {
      continue;
    }
    if (!(await claimMark(`offer-remind:${offer.id}`, ONCE, now))) continue;
    const view = offerView(request);
    const texted = await sendLeadOfferSms(
      pro.phone,
      offerReminderText(view.problems || view.category, offerUrl(offer.token)),
    );
    if (texted) {
      sent += 1;
      trackPro(pro, "offer_reminded", { request_id: request.id });
    }
  }
  return sent;
}

export function offerUrl(token: string) {
  return `${getAppUrl()}/p/${token}`;
}

export async function loadOfferByToken(token: string) {
  const [row] = await db
    .select({ offer: proOffers, request: requests, pro: pros })
    .from(proOffers)
    .innerJoin(requests, eq(requests.id, proOffers.requestId))
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .where(eq(proOffers.token, token))
    .limit(1);
  return row ?? null;
}

/**
 * The booked fixer's own price for a request, if they gave one when accepting.
 * This is what the customer is shown once the visit is confirmed.
 */
export async function quoteForRequest(request: Pick<Request, "id" | "proId">) {
  if (!request.proId) return null;
  const [row] = await db
    .select({ quote: proOffers.quote })
    .from(proOffers)
    .where(
      and(
        eq(proOffers.requestId, request.id),
        eq(proOffers.proId, request.proId),
        eq(proOffers.status, "accepted"),
      ),
    )
    .limit(1);
  return row?.quote ?? null;
}

/** Offers on one request with the fixers' names, for the admin screen. */
export function loadOffersForRequest(requestId: string) {
  return db
    .select({ offer: proOffers, pro: pros })
    .from(proOffers)
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .where(eq(proOffers.requestId, requestId))
    .orderBy(desc(proOffers.respondedAt), proOffers.createdAt);
}

/** A fixer's unanswered offers that can still be taken, newest first. */
export async function loadOpenOffersForPro(proId: string) {
  const rows = await db
    .select({ offer: proOffers, request: requests })
    .from(proOffers)
    .innerJoin(requests, eq(requests.id, proOffers.requestId))
    .where(and(eq(proOffers.proId, proId), eq(proOffers.status, "sent")))
    .orderBy(desc(proOffers.createdAt))
    .limit(10);
  return rows.filter((row) => requestIsOpenForOffers(row.request));
}
