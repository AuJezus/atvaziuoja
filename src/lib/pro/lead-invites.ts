import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { fixerLeads, pros, type FixerLead } from "@/db/schema";
import {
  notifyOpsInvitesHeld,
  notifyOpsLeadInvites,
  sendLeadInviteSms,
} from "@/lib/notifications";
import { trackLead } from "@/lib/server-analytics";
import {
  gatewayQueuedTimes,
  gatewayReport,
  smsGatewayConfig,
  spreadTimes,
} from "@/lib/sms-gateway";
import {
  neverLeftPhone,
  SMS_SEGMENT,
  withinSmsHours,
} from "@/lib/pro/lead-offers";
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

/** One plain SMS segment, signed like the emails, with a way out. */
export const LEAD_INVITE_TEXT =
  "Sveiki, cia Julija is Atvaziuoja.lt. Ieskome meistru Vilniuje, kuriems siustume klientu uzsakymus. Nemokama: atvaziuoja.lt/meistrams Nedomina? Atsakykite STOP";

if (LEAD_INVITE_TEXT.length > SMS_SEGMENT) {
  throw new Error("LEAD_INVITE_TEXT no longer fits one SMS");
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

/** Never-invited, never-texted-lately leads; oldest in the list go first. */
export function pickLeadsToInvite(
  all: FixerLead[],
  signedUpPhones: Set<string>,
  limit: number,
) {
  return all
    .filter(
      (lead) =>
        lead.status === "new" &&
        !lead.invitedAt &&
        !signedUpPhones.has(lead.phone),
    )
    .sort(
      (a, b) =>
        a.createdAt.getTime() - b.createdAt.getTime() ||
        a.id.localeCompare(b.id),
    )
    .slice(0, Math.max(0, limit));
}

/** Sends today's invitations. Returns how many the phone took and how many leads still wait. */
export async function sendLeadInvites(now = Date.now()) {
  const limit = leadInvitesPerDay();
  if (
    limit === 0 ||
    !smsGatewayConfig() ||
    !withinSmsHours(now) ||
    isQuietDay(now)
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
  const chosen = pickLeadsToInvite(all, signedUp, limit);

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
      LEAD_INVITE_TEXT,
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
