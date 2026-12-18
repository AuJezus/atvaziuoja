import { eq, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { opsMarks } from "@/db/schema";

/**
 * Durable "this was done at ..." notes shared by every server instance.
 * They make an alert go out once instead of on every check, and let exactly
 * one of several simultaneous runs do a piece of work.
 */

/** Longer than anything lives here: a mark claimed with this never repeats. */
export const ONCE = 100 * 365 * 24 * 3_600_000;

/**
 * Takes the mark if nobody took it in the last `everyMs`. True for exactly
 * one caller per period, however many run at the same moment.
 */
export async function claimMark(
  key: string,
  everyMs: number,
  now = Date.now(),
  note: string | null = null,
) {
  const rows = await db
    .insert(opsMarks)
    .values({ key, at: new Date(now), count: 1, note })
    .onConflictDoUpdate({
      target: opsMarks.key,
      set: {
        at: new Date(now),
        count: sql`${opsMarks.count} + 1`,
        note,
      },
      setWhere: lte(opsMarks.at, new Date(now - everyMs)),
    })
    .returning({ key: opsMarks.key });
  return rows.length > 0;
}

export async function getMark(key: string) {
  const [row] = await db
    .select()
    .from(opsMarks)
    .where(eq(opsMarks.key, key))
    .limit(1);
  return row ?? null;
}

/** Writes the mark whatever was there before. */
export async function setMark(
  key: string,
  now = Date.now(),
  values: { count?: number; note?: string | null } = {},
) {
  const row = {
    at: new Date(now),
    count: values.count ?? 1,
    note: values.note ?? null,
  };
  await db
    .insert(opsMarks)
    .values({ key, ...row })
    .onConflictDoUpdate({ target: opsMarks.key, set: row });
}

/** Removes the mark. True when there was one. */
export async function clearMark(key: string) {
  const rows = await db
    .delete(opsMarks)
    .where(eq(opsMarks.key, key))
    .returning({ key: opsMarks.key });
  return rows.length > 0;
}
