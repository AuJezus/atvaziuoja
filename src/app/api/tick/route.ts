import { NextResponse } from "next/server";
import { tickIfDue } from "@/lib/watchdog";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * The watchdog's heartbeat. It needs no secret: it takes no input, gives
 * nothing away, and extra calls do nothing (see tickIfDue). Three callers
 * keep it going, because none is punctual on its own: a scheduled GitHub
 * Action every ten minutes (.github/workflows/tick.yml, often late), one
 * Vercel cron per daytime hour (vercel.json; this plan allows each cron
 * once a day), and every text the phone reports.
 */
export async function GET() {
  return NextResponse.json({ ok: true, ran: await tickIfDue() });
}
