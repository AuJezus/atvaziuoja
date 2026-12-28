import { and, eq, gte, isNull, ne, or, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { proTradeIds } from "@/config/pro-options";
import { db } from "@/db";
import {
  fixerLeads,
  leadOffers,
  pros,
  smsMessages,
  type FixerLead,
} from "@/db/schema";
import { getAppUrl } from "@/lib/app-url";
import {
  notifyOpsInvitesHeld,
  notifyOpsLeadInvites,
  sendLeadInviteSms,
} from "@/lib/notifications";
import { trackLead, trackPro } from "@/lib/server-analytics";
import {
  gatewayQueuedTimes,
  gatewayReport,
  smsGatewayConfig,
  spreadTimes,
} from "@/lib/sms-gateway";
import { textsPaused } from "@/lib/sms-pause";
import { neverLeftPhone, withinSmsHours } from "@/lib/pro/lead-offers";
import { normalizePhone } from "@/lib/notifications-phone";
import { PRO_TZ } from "@/lib/pro/time";

/**
 * The one-off "join us" text to fixers found in public listings. Each lead
 * gets it once, a few leads per weekday, and only from the business phone's
 * own SIM (never through a paid provider). Job offers stay separate.
 */

/** Leads invited per run. 0 (the default) keeps the invitations off. */
export function leadInvitesPerDay() {
  const value = Number(process.env.LEAD_INVITES_PER_DAY);
  return Number.isFinite(value) && value > 0
    ? Math.min(Math.floor(value), 30)
    : 0;
}

/** The lead's own page: one tap there and job offers start coming. */
export function leadJoinUrl(leadId: string, base = getAppUrl()) {
  return `${base}/k/${leadId}`;
}

/**
 * One plain SMS segment (on the live address), signed like the emails, with
 * a way out. The link is the lead's own: it knows their name, number and
 * trade, so joining is one tap instead of the sign-up form.
 */
export function leadInviteText(leadId: string, base = getAppUrl()) {
  const link = leadJoinUrl(leadId, base).replace(/^https?:\/\//, "");
  return `Sveiki, cia Julija is Atvaziuoja.lt. Ieskome meistru Vilniuje, siustume jums klientu uzsakymus. Nemokama: ${link} Nedomina? Rasykite STOP`;
}

/**
 * Who is invited first. Most requests are small handyman jobs and that is
 * where we have the fewest fixers, then plumbing and electrics; a specialist
 * who only takes one kind of job (a locksmith) waits behind the generalists.
 */
export function inviteRank(lead: Pick<FixerLead, "trades" | "onlyProblems">) {
  const narrow = lead.onlyProblems?.length ? 1 : 0;
  if (lead.trades.includes("meistras")) return narrow;
  if (
    lead.trades.includes("santechnikas") ||
    lead.trades.includes("elektrikas")
  ) {
    return 2 + narrow;
  }
  if (lead.trades.includes("baldininkas")) return 4;
  return 5;
}

/** Days (MM-DD, Vilnius) when nobody wants a recruiting text. */
const QUIET_DAYS = new Set(["12-24", "12-25", "12-26", "12-31", "01-01"]);

export function isQuietDay(now: number) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: PRO_TZ,
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now));
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return QUIET_DAYS.has(`${get("month")}-${get("day")}`);
}

/**
 * A lead who got any text from us this recently is left alone by the cold
 * invitation: a "who are we" text hours after a job offer reads as spam.
 */
export const INVITE_QUIET_MS = 7 * 24 * 3_600_000;

/**
 * Never-invited leads: the trades we are shortest of first (inviteRank),
 * oldest in the list first within a trade. Skipped: anyone texted in the
 * last week (lastSmsAt) and anyone `inTouch`, the numbers that have written
 * to us, answered an offer, or were texted lately by hand.
 */
export function pickLeadsToInvite(
  all: FixerLead[],
  signedUpPhones: Set<string>,
  limit: number,
  known: { now?: number; inTouch?: Set<string> } = {},
) {
  const now = known.now ?? Date.now();
  return all
    .filter(
      (lead) =>
        lead.status === "new" &&
        !lead.invitedAt &&
        !signedUpPhones.has(lead.phone) &&
        !known.inTouch?.has(normalizePhone(lead.phone)) &&
        !(lead.lastSmsAt && now - lead.lastSmsAt.getTime() < INVITE_QUIET_MS),
    )
    .sort(
      (a, b) =>
        inviteRank(a) - inviteRank(b) ||
        a.createdAt.getTime() - b.createdAt.getTime() ||
        a.id.localeCompare(b.id),
    )
    .slice(0, Math.max(0, limit));
}

/**
 * Numbers the invitation must skip, read from what really happened rather
 * than from the lead row alone: every number that ever wrote to us, every
 * number we texted in the last week (job offers, reminders, texts sent by
 * hand through the admin tools), and every lead who answered a job offer.
 */
export async function phonesInTouch(now = Date.now()) {
  const texted = await db
    .selectDistinct({ phone: smsMessages.phone })
    .from(smsMessages)
    .where(
      or(
        eq(smsMessages.direction, "in"),
        gte(smsMessages.createdAt, new Date(now - INVITE_QUIET_MS)),
      ),
    );
  const answered = await db
    .selectDistinct({ phone: fixerLeads.phone })
    .from(leadOffers)
    .innerJoin(fixerLeads, eq(fixerLeads.id, leadOffers.leadId))
    .where(ne(leadOffers.status, "sent"));
  return new Set(
    [...texted, ...answered].map((row) => normalizePhone(row.phone)),
  );
}

/** Sends today's invitations. Returns how many the phone took and how many leads still wait. */
export async function sendLeadInvites(now = Date.now()) {
  const limit = leadInvitesPerDay();
  if (
    limit === 0 ||
    !smsGatewayConfig() ||
    !withinSmsHours(now) ||
    isQuietDay(now) ||
    (await textsPaused())
  ) {
    return { sent: 0, left: 0, skipped: true };
  }

  // The phone failed to send something in the last hours (no credit, no
  // signal): hold the round, or leads get marked invited without a text.
  try {
    const report = await gatewayReport(
      smsGatewayConfig()!,
      new Date(now - 6 * 3_600_000),
    );
    // A failed delivery report is not a reason to hold: the text went out.
    const unsent = report.failures.filter((failure) =>
      neverLeftPhone(failure.error),
    );
    if (unsent.length > 0) {
      await notifyOpsInvitesHeld(unsent.length, unsent[0].error);
      return { sent: 0, left: 0, skipped: true, held: true };
    }
  } catch (error) {
    console.error("[lead invites] gateway check failed", error);
  }

  const all = await db
    .select()
    .from(fixerLeads)
    .where(and(eq(fixerLeads.status, "new"), isNull(fixerLeads.invitedAt)));
  const signedUp = new Set(
    (await db.select({ phone: pros.phone }).from(pros)).map((row) => row.phone),
  );
  const chosen = pickLeadsToInvite(all, signedUp, limit, {
    now,
    inTouch: await phonesInTouch(now),
  });

  // One text every 5 to 10 minutes, and never within a minute of a job text
  // already queued: the operator limits a SIM that texts many numbers fast.
  const times = spreadTimes(chosen.length, Date.now(), {
    firstMs: 60_000,
    minGapMs: 5 * 60_000,
    maxGapMs: 10 * 60_000,
    taken: await gatewayQueuedTimes(smsGatewayConfig()!),
  });
  let sent = 0;
  for (const [index, lead] of chosen.entries()) {
    // Claim the lead first, so a retried run can never text someone twice.
    const claimed = await db
      .update(fixerLeads)
      .set({ invitedAt: new Date(now), lastSmsAt: new Date(now) })
      .where(and(eq(fixerLeads.id, lead.id), isNull(fixerLeads.invitedAt)))
      .returning({ id: fixerLeads.id });
    if (claimed.length === 0) continue;
    const delivered = await sendLeadInviteSms(
      lead.phone,
      leadInviteText(lead.id),
      times[index],
    );
    if (!delivered) {
      await db
        .update(fixerLeads)
        .set({ invitedAt: null, lastSmsAt: lead.lastSmsAt })
        .where(eq(fixerLeads.id, lead.id));
      break; // The phone or gateway is down: try again tomorrow.
    }
    trackLead(lead.id, "invite_sent", { channel: "sms" });
    sent += 1;
  }

  const [{ left }] = await db
    .select({ left: sql<number>`count(*)` })
    .from(fixerLeads)
    .where(and(eq(fixerLeads.status, "new"), isNull(fixerLeads.invitedAt)));
  if (sent > 0) {
    try {
      await notifyOpsLeadInvites(sent, Number(left));
    } catch (error) {
      console.error("notifyOpsLeadInvites failed", error);
    }
  }
  return { sent, left: Number(left), skipped: false };
}

/** A "STOP" reply: that number never gets another text from us. */
export async function stopLeadByPhone(phone: string) {
  const stopped = await db
    .update(fixerLeads)
    .set({ status: "stopped" })
    .where(eq(fixerLeads.phone, phone))
    .returning({ name: fixerLeads.name });
  return stopped[0]?.name ?? null;
}

export async function leadNameByPhone(phone: string) {
  const [lead] = await db
    .select({ name: fixerLeads.name })
    .from(fixerLeads)
    .where(eq(fixerLeads.phone, phone))
    .limit(1);
  return lead?.name ?? null;
}

/**
 * The name to pre-fill on the join page. Many leads are filed under what
 * their ad says ("Meistras į namus (skelbiu.lt 123)"), which nobody wants to
 * be called: those get an empty field instead.
 */
export function leadOwnName(name: string) {
  const bare = name.replace(/\s*\([^)]*\)/g, "").trim();
  const generic =
    /^(meistr|santechni|elektrik|bald|apdail|vidaus|spyn|but|lang|grind|snieg|patyr|privatus|universalus|profesional|avarin|dur)/i;
  return !bare || generic.test(bare) || /\d{4,}|,/.test(bare) ? "" : bare;
}

/** The lead behind a personal join link (/k/<key>), whatever their status. */
export async function loadLeadByKey(key: string) {
  if (!/^[\w-]{10,24}$/.test(key)) return null;
  const [lead] = await db
    .select()
    .from(fixerLeads)
    .where(eq(fixerLeads.id, key))
    .limit(1);
  return lead ?? null;
}

/** The fixer a lead became, if they have joined. */
export async function proOfLead(lead: Pick<FixerLead, "phone">) {
  const [pro] = await db
    .select()
    .from(pros)
    .where(eq(pros.phone, lead.phone))
    .limit(1);
  return pro ?? null;
}

/**
 * A lead tapped "send me jobs" on their own link: they become a fixer (the
 * tap is the consent to job offers) with the name and trades they confirmed.
 * Safe to repeat: a second tap changes nothing. `created` is false when the
 * number was a fixer already.
 */
export async function joinLead(
  lead: FixerLead,
  answers: { name?: string | null; trades?: string[] } = {},
) {
  const known = new Set<string>(proTradeIds);
  const picked = [...new Set(answers.trades ?? [])].filter((id) =>
    known.has(id),
  );
  const trades = picked.length > 0 ? picked : lead.trades;
  const name =
    answers.name?.trim().slice(0, 120) || leadOwnName(lead.name) || lead.name;
  const now = new Date();
  let pro = await proOfLead(lead);
  const created = !pro;
  if (!pro) {
    [pro] = await db
      .insert(pros)
      .values({
        id: nanoid(),
        name,
        phone: lead.phone,
        trades,
        areas: ["all"],
        availability: [],
        note: lead.onlyProblems?.length
          ? `Prisijungė iš SMS kvietimo. Skelbime tik: ${lead.onlyProblems.join(", ")}.`
          : "Prisijungė iš SMS kvietimo.",
        offersConsentAt: now,
        status: "new",
      })
      .onConflictDoNothing()
      .returning();
    pro ??= (await proOfLead(lead))!;
    trackPro(pro, "pro_signed_up", {
      kind: "from_sms_invite",
      trades: pro.trades,
      areas: pro.areas,
    });
  }
  await db
    .update(fixerLeads)
    .set({ status: "joined", unanswered: 0 })
    .where(eq(fixerLeads.id, lead.id));
  return { pro, created };
}
