import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { sendLeadInvites } from "@/lib/pro/lead-invites";

import { getAppUrl } from "@/lib/app-url";
import { SITE_PHONE } from "@/lib/seo";
import { ensureInboundWebhook } from "@/lib/sms-gateway";
import { textsPaused } from "@/lib/sms-pause";
export const dynamic = "force-dynamic";

/**
 * Weekday round of "join us" texts to fixer leads, sent from the business
 * phone. Off until LEAD_INVITES_PER_DAY and the SMS gateway are set.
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
  return NextResponse.json({ ok: true, ...(await sendLeadInvites()) });
}
