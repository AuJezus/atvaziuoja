import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import {
  fixerLeads,
  leadOffers,
  proOffers,
  pros,
  requests,
  smsMessages,
  type FixerLead,
  type Request,
} from "@/db/schema";
import { getAppUrl } from "@/lib/app-url";
import {
  normalizePhone,
  notifyOpsLeadOffers,
  notifyOpsSmsRetried,
  sendLeadOfferSms,
} from "@/lib/notifications";
import {
  gatewayHasMessage,
  gatewayPhoneHash,
  gatewayQueuedTimes,
  smsGatewayConfig,
  spreadTimes,
  type GatewayReport,
} from "@/lib/sms-gateway";
import { textsPaused } from "@/lib/sms-pause";
import { trackLead, trackPro } from "@/lib/server-analytics";
import {
  offerView,
  requestIsOpenForOffers,
  type OfferView,
} from "@/lib/pro/offers";
import { PRO_TZ } from "@/lib/pro/time";

/**
 * Job offers by SMS to fixers who have not signed up yet. A lead only hears
 * from us when a real customer needs their trade, never more often than the
 * limits below, and can stop the texts from the link in every message.
 */

const HOUR = 60 * 60_000;

/** Leave a lead alone for two days after a text. */
export const LEAD_REST_MS = 48 * HOUR;
/** After this many ignored texts in a row we stop writing. */
export const LEAD_MAX_UNANSWERED = 3;
/** Texts go out only inside these Vilnius hours. */
export const LEAD_SMS_FROM_HOUR = 8;
export const LEAD_SMS_TO_HOUR = 20;
/** A request older than this is not worth a fixer's attention any more. */
const REQUEST_FRESH_MS = 48 * HOUR;

function envInt(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

/** How many leads are texted about one request. 0 switches the texts off. */
export const leadsPerRequest = () => envInt("LEAD_SMS_PER_REQUEST", 8);
/** Hard ceiling on texts in any 30 days, so the bill cannot run away. */
export const leadSmsMonthlyCap = () => envInt("LEAD_SMS_MONTHLY_CAP", 300);

export function vilniusHour(now: number) {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: PRO_TZ,
      hourCycle: "h23",
      hour: "2-digit",
    }).format(new Date(now)),
  );
}

export function withinSmsHours(now: number) {
  const hour = vilniusHour(now);
  return hour >= LEAD_SMS_FROM_HOUR && hour < LEAD_SMS_TO_HOUR;
}

function leadFitsJob(lead: FixerLead, request: Request) {
  if (!lead.trades.includes(request.category)) return false;
  if (!lead.onlyProblems?.length) return true;
  return (request.problems ?? []).some((id) => lead.onlyProblems!.includes(id));
}

/**
 * Leads to text about this request: right trade, not stopped or joined, not
 * texted in the last two days, not ignoring us. The least-bothered go first.
 */
export function pickLeadsForOffer(
  all: FixerLead[],
  request: Request,
  now: number,
  limit: number,
  /** Numbers to leave alone for now, see phonesResting. */
  resting: Set<string> = new Set(),
) {
  return all
    .filter(
      (lead) =>
        lead.status === "new" &&
        !resting.has(normalizePhone(lead.phone)) &&
        lead.unanswered < LEAD_MAX_UNANSWERED &&
        (!lead.lastSmsAt || now - lead.lastSmsAt.getTime() >= LEAD_REST_MS) &&
        leadFitsJob(lead, request),
    )
    .sort(
      (a, b) =>
        a.unanswered - b.unanswered ||
        (a.lastSmsAt?.getTime() ?? 0) - (b.lastSmsAt?.getTime() ?? 0) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, Math.max(0, limit));
}

/** After a "no" (by text or on the link) a lead gets no job texts this long. */
export const LEAD_DECLINE_REST_MS = 7 * 24 * HOUR;

/**
 * Numbers a job text must skip right now, read from what really happened
 * and not from the lead row alone: anyone we texted in the last two days
 * (also by hand through the admin tools) and anyone who said no to a job in
 * the last week ("busy until Christmas" should not get the next job two
 * days later).
 */
export async function phonesResting(now = Date.now()) {
  const texted = await db
    .selectDistinct({ phone: smsMessages.phone })
    .from(smsMessages)
    .where(
      and(
        eq(smsMessages.direction, "out"),
        gte(smsMessages.createdAt, new Date(now - LEAD_REST_MS)),
      ),
    );
  const declined = await db
    .selectDistinct({ phone: fixerLeads.phone })
    .from(leadOffers)
    .innerJoin(fixerLeads, eq(fixerLeads.id, leadOffers.leadId))
    .where(
      and(
        eq(leadOffers.status, "declined"),
        gte(leadOffers.respondedAt, new Date(now - LEAD_DECLINE_REST_MS)),
      ),
    );
  return new Set(
    [...texted, ...declined].map((row) => normalizePhone(row.phone)),
  );
}

/** One SMS segment is 160 plain characters; accents would halve that. */
export const SMS_SEGMENT = 160;

function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/€/g, "EUR")
    .replace(/[„“”]/g, '"')
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The job in `room` characters without cutting a word in half: as many whole
 * problems as fit plus "+N" for the rest, and only when even the first one
 * is too long, that one cut at a word with "..".
 */
export function fitJob(job: string, room: number) {
  if (job.length <= room) return job;
  const items = job.split(", ");
  for (let kept = items.length - 1; kept >= 1; kept -= 1) {
    const text = `${items.slice(0, kept).join(", ")} +${items.length - kept}`;
    if (text.length <= room) return text;
  }
  const more = items.length > 1 ? ` +${items.length - 1}` : "";
  const space = Math.max(0, room - more.length - 2);
  const cut = items[0].slice(0, space + 1);
  const atWord = cut.lastIndexOf(" ");
  const first = (
    atWord > 0 ? cut.slice(0, atWord) : cut.slice(0, space)
  ).trim();
  return `${first}..${more}`;
}

/** The whole offer in one plain SMS segment; the job text gives way first. */
export function leadSmsText(view: OfferView, link: string) {
  const head = "Atvaziuoja.lt: klientas iesko meistro. ";
  const tail = ` Ar imtumete? ${link.replace(/^https?:\/\//, "")}`;
  const details = [
    view.area.replace(/, Vilnius$/, ""),
    view.when,
    view.price ? `~${view.price}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const job = plain(view.problems || view.category);
  const rest = plain(details ? `, ${details}.` : ".");
  const room = SMS_SEGMENT - head.length - tail.length - rest.length;
  const shown = fitJob(job, room);
  return `${head}${shown}${rest}${tail}`;
}

export function leadOfferUrl(token: string) {
  return `${getAppUrl()}/p/${token}`;
}

/**
 * Texts a new request to matching leads. Safe to call again: a lead hears
 * about a request once. Returns how many texts were handed to the provider.
 */
export async function offerRequestToLeads(
  request: Request,
  now = Date.now(),
  /** A fallback round: its own size, and its own note to ops. */
  options: { limit?: number; quiet?: boolean } = {},
) {
  const perRequest =
    leadsPerRequest() === 0 ? 0 : (options.limit ?? leadsPerRequest());
  if (
    perRequest === 0 ||
    request.aiTriage?.spamLikely ||
    !requestIsOpenForOffers(request) ||
    now - request.createdAt.getTime() > REQUEST_FRESH_MS ||
    !withinSmsHours(now) ||
    (await textsPaused())
  ) {
    return 0;
  }

  const [{ sentLately }] = await db
    .select({ sentLately: sql<number>`count(*)` })
    .from(leadOffers)
    .where(gte(leadOffers.createdAt, new Date(now - 30 * 24 * HOUR)));
  const budget = leadSmsMonthlyCap() - Number(sentLately);
  if (budget <= 0) return 0;

  const all = await db
    .select()
    .from(fixerLeads)
    .where(eq(fixerLeads.status, "new"));
  // Someone who signed up since is reached as a fixer, not as a lead.
  const signedUp = new Set(
    (await db.select({ phone: pros.phone }).from(pros)).map((row) => row.phone),
  );
  const chosen = pickLeadsForOffer(
    all.filter((lead) => !signedUp.has(lead.phone)),
    request,
    now,
    Math.min(perRequest, budget),
    await phonesResting(now),
  );
  const view = offerView(request);

  // Job texts go first in the phone's queue, but still 1 to 2 minutes
  // apart: eight at once got some of them refused by the operator.
  const times = spreadTimes(chosen.length, Date.now(), {
    firstMs: 20_000,
    minGapMs: 60_000,
    maxGapMs: 120_000,
    taken: await queuedTimes(),
  });
  let sent = 0;
  for (const [index, lead] of chosen.entries()) {
    const [offer] = await db
      .insert(leadOffers)
      .values({
        id: nanoid(12),
        requestId: request.id,
        leadId: lead.id,
        token: nanoid(12),
      })
      .onConflictDoNothing()
      .returning();
    if (!offer) continue;
    const delivered = await sendLeadOfferSms(
      lead.phone,
      leadSmsText(view, leadOfferUrl(offer.token)),
      times[index],
    );
    if (!delivered) {
      // Not sent (no provider, bad number): do not count it against the lead.
      await db.delete(leadOffers).where(eq(leadOffers.id, offer.id));
      continue;
    }
    await db
      .update(fixerLeads)
      .set({ unanswered: lead.unanswered + 1, lastSmsAt: new Date(now) })
      .where(eq(fixerLeads.id, lead.id));
    trackLead(lead.id, "offer_sent", {
      channel: "sms",
      delivered: true,
      request_id: request.id,
      category: request.category,
    });
    sent += 1;
  }
  if (sent > 0 && !options.quiet) {
    try {
      await notifyOpsLeadOffers(request, sent);
    } catch (error) {
      console.error("notifyOpsLeadOffers failed", error);
    }
  }
  return sent;
}

/**
 * Morning catch-up: requests that arrived outside texting hours and are
 * still waiting get their texts now.
 */
export async function offerWaitingRequestsToLeads(now = Date.now()) {
  if (leadsPerRequest() === 0 || !withinSmsHours(now)) return 0;
  const waiting = await db
    .select()
    .from(requests)
    .where(
      and(
        inArray(requests.status, ["new", "reviewing"]),
        gte(requests.createdAt, new Date(now - REQUEST_FRESH_MS)),
      ),
    );
  let sent = 0;
  for (const request of waiting) {
    const [already] = await db
      .select({ id: leadOffers.id })
      .from(leadOffers)
      .where(eq(leadOffers.requestId, request.id))
      .limit(1);
    if (already) continue;
    sent += await offerRequestToLeads(request, now);
  }
  return sent;
}

export async function loadLeadOfferByToken(token: string) {
  const [row] = await db
    .select({ offer: leadOffers, request: requests, lead: fixerLeads })
    .from(leadOffers)
    .innerJoin(requests, eq(requests.id, leadOffers.requestId))
    .innerJoin(fixerLeads, eq(fixerLeads.id, leadOffers.leadId))
    .where(eq(leadOffers.token, token))
    .limit(1);
  return row ?? null;
}

/**
 * A lead said yes: they become a fixer (their tap is the consent to job
 * offers) with an accepted offer on this request. Returns the token of that
 * fixer offer, whose page takes over from here.
 */
export async function acceptLeadOffer(
  row: NonNullable<Awaited<ReturnType<typeof loadLeadOfferByToken>>>,
  quote: string | null = null,
  /** The arrival time for the customer, from the hour the fixer picked. */
  visitWindow: string | null = null,
) {
  const { lead, offer, request } = row;
  const now = new Date();
  let [pro] = await db
    .select()
    .from(pros)
    .where(eq(pros.phone, lead.phone))
    .limit(1);
  if (!pro) {
    [pro] = await db
      .insert(pros)
      .values({
        id: nanoid(),
        name: lead.name,
        phone: lead.phone,
        trades: lead.trades,
        areas: ["all"],
        availability: [],
        note: "Prisijungė priėmęs darbo pasiūlymą SMS žinute.",
        offersConsentAt: now,
        status: "new",
      })
      .returning();
    trackPro(pro, "pro_signed_up", {
      kind: "from_sms_offer",
      trades: pro.trades,
      areas: pro.areas,
    });
  }
  await db
    .insert(proOffers)
    .values({
      id: nanoid(12),
      requestId: request.id,
      proId: pro.id,
      token: nanoid(28),
      status: "accepted",
      respondedAt: now,
      quote,
      visitWindow,
    })
    .onConflictDoNothing();
  const [proOffer] = await db
    .select()
    .from(proOffers)
    .where(
      and(eq(proOffers.requestId, request.id), eq(proOffers.proId, pro.id)),
    )
    .limit(1);
  await db
    .update(leadOffers)
    .set({ status: "accepted", respondedAt: now })
    .where(eq(leadOffers.id, offer.id));
  await db
    .update(fixerLeads)
    .set({ status: "joined", unanswered: 0 })
    .where(eq(fixerLeads.id, lead.id));
  return { pro, token: proOffer.token };
}

export async function declineLeadOffer(offerId: string, leadId: string) {
  await db
    .update(leadOffers)
    .set({ status: "declined", respondedAt: new Date() })
    .where(eq(leadOffers.id, offerId));
  await db
    .update(fixerLeads)
    .set({ unanswered: 0 })
    .where(eq(fixerLeads.id, leadId));
}

export async function stopLead(leadId: string) {
  await db
    .update(fixerLeads)
    .set({ status: "stopped" })
    .where(eq(fixerLeads.id, leadId));
}

/** Send times of texts already waiting on the phone, to keep clear of. */
async function queuedTimes() {
  const config = smsGatewayConfig();
  return config ? gatewayQueuedTimes(config) : [];
}

/** How many times a job text the phone failed to send is tried again. */
const OFFER_RETRIES = 4;

/** The id a retry is sent under, so the gateway's list shows it was made. */
export function retryId(offerId: string, attempt: number) {
  return `r${attempt}-${offerId}`;
}

/**
 * Which attempt comes next for an offer whose first text failed, or 0 when
 * nothing should be sent: the last retry is still on its way or went out,
 * or all retries are used up. `states` are the gateway's texts by id.
 */
export function nextRetry(offerId: string, states: Record<string, string>) {
  let last = 0;
  for (let attempt = 1; attempt <= OFFER_RETRIES; attempt += 1) {
    if (retryId(offerId, attempt) in states) last = attempt;
  }
  if (last === 0) return 1;
  if (states[retryId(offerId, last)] !== "Failed") return 0;
  return last < OFFER_RETRIES ? last + 1 : 0;
}

/**
 * True when the phone never got the text out. A failed delivery report
 * ("Delivery result from SC ...") is different: the operator took the text
 * and it shows as sent on the fixer's side often enough, so sending it again
 * would give them the same offer twice.
 */
export function neverLeftPhone(error: string) {
  return !/^delivery result/i.test(error.trim());
}

/**
 * Job texts the phone could not send (no signal, operator refusal) go out
 * again, spaced like any other job text. Only the still-unanswered offer of
 * an open request is repeated, and at most OFFER_RETRIES times.
 */
export async function retryFailedLeadOffers(
  report: GatewayReport,
  now = Date.now(),
) {
  const unsent = report.failures.filter((failure) =>
    neverLeftPhone(failure.error),
  );
  if (unsent.length === 0 || !withinSmsHours(now) || (await textsPaused()))
    return 0;
  const failed = new Set(unsent.map((failure) => failure.phone));
  // The gateway lists a number in full until it has processed the text.
  const leads = (await db.select().from(fixerLeads)).filter((lead) => {
    const phone = normalizePhone(lead.phone);
    return (
      lead.status === "new" &&
      (failed.has(phone) || failed.has(gatewayPhoneHash(phone)))
    );
  });

  const due: { phone: string; text: string; id: string }[] = [];
  for (const lead of leads) {
    const [offer] = await db
      .select()
      .from(leadOffers)
      .where(
        and(
          eq(leadOffers.leadId, lead.id),
          gte(leadOffers.createdAt, new Date(now - 24 * HOUR)),
        ),
      )
      .orderBy(desc(leadOffers.createdAt))
      .limit(1);
    if (!offer || offer.status !== "sent") continue;
    const attempt = nextRetry(offer.id, report.states);
    if (attempt === 0) continue;
    const [request] = await db
      .select()
      .from(requests)
      .where(eq(requests.id, offer.requestId))
      .limit(1);
    if (!request || !requestIsOpenForOffers(request)) continue;
    due.push({
      phone: lead.phone,
      text: leadSmsText(offerView(request), leadOfferUrl(offer.token)),
      id: retryId(offer.id, attempt),
    });
  }

  const times = spreadTimes(due.length, Date.now(), {
    firstMs: 20_000,
    minGapMs: 60_000,
    maxGapMs: 120_000,
    taken: await queuedTimes(),
  });
  let sent = 0;
  for (const [index, text] of due.entries()) {
    if (await sendLeadOfferSms(text.phone, text.text, times[index], text.id)) {
      sent += 1;
    }
  }
  if (sent > 0) {
    try {
      await notifyOpsSmsRetried(sent);
    } catch (error) {
      console.error("notifyOpsSmsRetried failed", error);
    }
  }
  return sent;
}

/** The texts that answer a "gerai": each fits one plain SMS with its link. */
export function yesReplyText(link: string | null, joinLink?: string) {
  const bare = (url: string) => url.replace(/^https?:\/\//, "");
  if (link) {
    return `Aciu! Kad darbas butu jusu, paspauskite nuoroda ir patvirtinkite: ${bare(link)}`;
  }
  return joinLink
    ? `Aciu! Patvirtinkite vienu paspaudimu ir siusime jums uzsakymus: ${bare(joinLink)}`
    : "Aciu! Registracija trunka 2 min., po jos siusime uzsakymus: atvaziuoja.lt/meistrams";
}

/**
 * A fixer lead answered "gerai" by text instead of using the link: one short
 * text back with the link again. For a job offer still open that is the
 * offer's own link; for an invitation, the sign-up page. Each offer (or
 * invitation) is answered once. Returns what was done, for the ops note.
 */
export async function answerYesReply(sender: string, now = Date.now()) {
  const config = smsGatewayConfig();
  if (!config) return null;
  const phone = normalizePhone(sender);
  const lead = (await db.select().from(fixerLeads)).find(
    (row) => normalizePhone(row.phone) === phone,
  );
  if (!lead || lead.status !== "new") return "not-a-lead";

  const [offer] = await db
    .select()
    .from(leadOffers)
    .where(
      and(
        eq(leadOffers.leadId, lead.id),
        gte(leadOffers.createdAt, new Date(now - REQUEST_FRESH_MS)),
      ),
    )
    .orderBy(desc(leadOffers.createdAt))
    .limit(1);
  let link: string | null = null;
  let id = `yi-${lead.id}`.slice(0, 36);
  if (offer && offer.status === "sent") {
    const [request] = await db
      .select()
      .from(requests)
      .where(eq(requests.id, offer.requestId))
      .limit(1);
    if (request && requestIsOpenForOffers(request)) {
      link = leadOfferUrl(offer.token);
      id = `y-${offer.id}`;
    }
  }
  if (!link && !lead.invitedAt && !offer) return "nothing-to-answer";
  if (await textsPaused()) return "send-failed";
  if (await gatewayHasMessage(config, id)) return "already";
  const sent = await sendLeadOfferSms(
    lead.phone,
    yesReplyText(link, `${getAppUrl()}/k/${lead.id}`),
    undefined,
    id,
  );
  if (!sent) return "send-failed";
  return link ? "offer-link" : "signup-link";
}

/**
 * A fixer lead said no by text: their latest unanswered offer is marked
 * declined, as if they had pressed "no" on the link. Returns the lead's
 * name when an offer was closed.
 */
export async function declineByReply(sender: string, now = Date.now()) {
  const phone = normalizePhone(sender);
  const lead = (await db.select().from(fixerLeads)).find(
    (row) => normalizePhone(row.phone) === phone,
  );
  if (!lead) return null;
  const [offer] = await db
    .select()
    .from(leadOffers)
    .where(
      and(
        eq(leadOffers.leadId, lead.id),
        gte(leadOffers.createdAt, new Date(now - REQUEST_FRESH_MS)),
      ),
    )
    .orderBy(desc(leadOffers.createdAt))
    .limit(1);
  if (!offer || offer.status !== "sent") {
    // Nothing open to refuse: the "no" answers our invitation, and whoever
    // is not interested in joining should not get job texts either.
    if (
      !offer &&
      lead.status === "new" &&
      lead.invitedAt &&
      now - lead.invitedAt.getTime() < LEAD_DECLINE_REST_MS
    ) {
      await stopLead(lead.id);
      return lead.name;
    }
    return null;
  }
  await declineLeadOffer(offer.id, lead.id);
  return lead.name;
}
