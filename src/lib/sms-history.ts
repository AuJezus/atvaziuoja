import { desc, eq } from "drizzle-orm";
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
) {
  try {
    await db.insert(smsMessages).values({ direction, phone, body });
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
