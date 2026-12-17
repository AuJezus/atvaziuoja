import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron-auth";
import { notifyOpsSmsStatus } from "@/lib/notifications";
import { retryFailedLeadOffers } from "@/lib/pro/lead-offers";
import { gatewayReport, smsGatewayConfig } from "@/lib/sms-gateway";

export const dynamic = "force-dynamic";

const HOURS = 24;

/**
 * Evening check of what the business phone did with the day's texts: how
 * many were delivered, are still waiting or failed, and whether the phone
 * is online. Ops get it on Telegram. Job texts the phone failed to send are
 * sent once more (see retryFailedLeadOffers).
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const config = smsGatewayConfig();
  if (!config) return NextResponse.json({ ok: true, skipped: true });
  const now = new Date();
  const report = await gatewayReport(
    config,
    new Date(now.getTime() - HOURS * 3_600_000),
  );
  console.info("[sms status]", JSON.stringify(report));
  await notifyOpsSmsStatus(report, now, HOURS);
  let retried = 0;
  try {
    retried = await retryFailedLeadOffers(report, now.getTime());
  } catch (error) {
    console.error("[sms status] retry failed", error);
  }
  console.info("[sms status] retried", retried);
  return NextResponse.json({
    ok: true,
    retried,
    counts: report.counts,
    total: report.total,
    failed: report.failures.length,
    phoneLastSeen: report.phoneLastSeen,
  });
}
