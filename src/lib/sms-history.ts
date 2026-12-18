import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/db";
import { smsMessages } from "@/db/schema";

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
