import { NextResponse } from "next/server";
import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { ageLabel, buildQueue, isStale, waitingMs } from "@/lib/admin-queue";
import { getCategory } from "@/config/catalog";
import { cronAuthorized } from "@/lib/cron-auth";
import { notifyOpsDigest } from "@/lib/notifications";
import { askDueCloseouts } from "@/lib/closeout/service";

import { getAppUrl } from "@/lib/app-url";
import { SITE_PHONE } from "@/lib/seo";
import { ensureInboundWebhook } from "@/lib/sms-gateway";
import { textsPaused } from "@/lib/sms-pause";
import { runWatchdog } from "@/lib/watchdog";
export const dynamic = "force-dynamic";

const groupTitles = {
  new: "Naujos, laukia atsakymo",
  finding: "Ieškome meistro",
  closeout: "Patvirtinti vizitai, pažymėti atliktus",
};

const MAX_LINES_PER_GROUP = 8;

/**
 * Daily Telegram summary of every request still waiting on the admin, so
 * nothing goes stale even on a day the admin never opens the panel. Sends
 * nothing when the queue is empty.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    await ensureInboundWebhook(
      getAppUrl(),
      process.env,
      (await textsPaused())
        ? null
        : {
            to: SITE_PHONE,
            text: "Atvaziuoja.lt: telefonas prijungtas, SMS siuntimas veikia.",
          },
    );
  } catch (error) {
    console.error("ensureInboundWebhook failed", error);
  }
  // The daily backstop for the watchdog, should its ten-minute caller stop.
  // It also sends overnight requests to fixers, now that texting is allowed.
  try {
    await runWatchdog();
  } catch (error) {
    console.error("runWatchdog failed", error);
  }

  // Yesterday's visits: ask the booked fixers whether the jobs are done.
  try {
    await askDueCloseouts();
  } catch (error) {
    console.error("askDueCloseouts failed", error);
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
