import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { sendLeadInvites } from "@/lib/pro/lead-invites";

export const dynamic = "force-dynamic";

/**
 * Weekday round of "join us" texts to fixer leads, sent from the business
 * phone. Off until LEAD_INVITES_PER_DAY and the SMS gateway are set.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, ...(await sendLeadInvites()) });
}
