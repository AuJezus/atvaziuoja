import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/db";
import { fixerLeads, pros, requests, smsMessages } from "@/db/schema";
import { normalizePhone } from "@/lib/notifications-phone";

/**
 * Keeps one sent or received text. Never throws: a text that went out must
 * not look failed because the note about it could not be written.
 */
export async function recordSms(
  direction: "in" | "out",
  phone: string,
  body: string,
  gatewayId: string | null = null,
) {
  try {
    await db.insert(smsMessages).values({ direction, phone, body, gatewayId });
  } catch (error) {
    console.error("[sms history] not saved", error);
  }
}

/**
 * Whether a number belongs to someone the site knows: a customer, a signed-up
 * fixer, a fixer lead, or anyone the site has texted. Texts from any other
 * number are somebody's private post on the same phone and are not kept.
 */
export async function isKnownNumber(phone: string) {
  const wanted = normalizePhone(phone);
  if (!wanted) return false;
  const [texted] = await db
    .select({ id: smsMessages.id })
    .from(smsMessages)
    .where(and(eq(smsMessages.direction, "out"), eq(smsMessages.phone, wanted)))
    .limit(1);
  if (texted) return true;
  // People type numbers in many shapes, so compare them normalised.
  const lists = await Promise.all([
    db.selectDistinct({ phone: pros.phone }).from(pros),
    db.selectDistinct({ phone: fixerLeads.phone }).from(fixerLeads),
    db.selectDistinct({ phone: requests.phone }).from(requests),
  ]);
  return lists.some((rows) =>
    rows.some((row) => normalizePhone(row.phone) === wanted),
  );
}

/** Recent texts, newest first; with a phone, only that conversation. */
export async function recentSms(phone: string | null, limit: number) {
  const rows = await db
    .select()
    .from(smsMessages)
    .where(phone ? eq(smsMessages.phone, phone) : undefined)
    .orderBy(desc(smsMessages.createdAt), desc(smsMessages.id))
    .limit(limit);
  return rows.map((row) => ({
    at: row.createdAt.toISOString(),
    direction: row.direction,
    phone: row.phone,
    text: row.body,
  }));
}

/** True when these exact words went to this number in the last `withinMs`. */
export async function sentJustNow(
  phone: string,
  body: string,
  withinMs: number,
) {
  try {
    const [row] = await db
      .select({ id: smsMessages.id })
      .from(smsMessages)
      .where(
        and(
          eq(smsMessages.direction, "out"),
          eq(smsMessages.phone, phone),
          eq(smsMessages.body, body),
          gte(smsMessages.createdAt, new Date(Date.now() - withinMs)),
        ),
      )
      .limit(1);
    return Boolean(row);
  } catch (error) {
    // Better a possible repeat than a text that is never sent.
    console.error("[sms history] duplicate check failed", error);
    return false;
  }
}

/** The sent texts behind these gateway ids: who each was for and its words. */
export async function sentTextsByGatewayId(ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(smsMessages)
    .where(inArray(smsMessages.gatewayId, ids));
}
