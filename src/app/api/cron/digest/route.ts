import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { ageLabel, buildQueue, isStale, waitingMs } from "@/lib/admin-queue";
import { getCategory } from "@/config/catalog";
import { notifyOpsDigest } from "@/lib/notifications";
import { offerWaitingRequestsToLeads } from "@/lib/pro/lead-offers";

export const dynamic = "force-dynamic";

const groupTitles = {
  new: "Naujos, laukia atsakymo",
  finding: "Ieškome meistro",
  closeout: "Patvirtinti vizitai, pažymėti atliktus",
};

const MAX_LINES_PER_GROUP = 8;

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Daily Telegram summary of every request still waiting on the admin, so
 * nothing goes stale even on a day the admin never opens the panel. Sends
 * nothing when the queue is empty.
 */
export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Requests that came in overnight could not be texted to fixers then.
  try {
    await offerWaitingRequestsToLeads();
  } catch (error) {
    console.error("offerWaitingRequestsToLeads failed", error);
  }

  const open = await db
    .select()
    .from(requests)
    .where(inArray(requests.status, ["new", "reviewing", "confirmed"]));
  if (open.length === 0) return NextResponse.json({ ok: true, open: 0 });

  const now = Date.now();
  const lines: string[] = [];
  for (const group of buildQueue(open, now)) {
    lines.push("", `${groupTitles[group.id]} (${group.rows.length})`);
    for (const row of group.rows.slice(0, MAX_LINES_PER_GROUP)) {
      const category = getCategory(row.category)?.label ?? row.category;
      lines.push(
        `${isStale(row, now) ? "⚠️" : "•"} ${row.publicCode} ${category}, ${row.name}, ${ageLabel(waitingMs(row, now))}`,
      );
    }
    if (group.rows.length > MAX_LINES_PER_GROUP) {
      lines.push(`… ir dar ${group.rows.length - MAX_LINES_PER_GROUP}`);
    }
  }

  await notifyOpsDigest(lines, open.length);
  return NextResponse.json({ ok: true, open: open.length });
}
