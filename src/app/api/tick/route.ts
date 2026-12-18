import { NextResponse } from "next/server";
import { claimMark } from "@/lib/ops-marks";
import { runWatchdog } from "@/lib/watchdog";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** However often this is called, the watchdog runs at most this often. */
const EVERY_MS = 4 * 60_000;

/**
 * The watchdog's heartbeat. Vercel's own cron runs once a day on this plan,
 * so a scheduled GitHub Action calls this every ten minutes instead (see
 * .github/workflows/tick.yml). It needs no secret: it takes no input, gives
 * nothing away, and the mark makes extra calls do nothing.
 */
export async function GET() {
  if (!(await claimMark("tick", EVERY_MS))) {
    return NextResponse.json({ ok: true, ran: false });
  }
  await runWatchdog();
  return NextResponse.json({ ok: true, ran: true });
}
