import { NextResponse } from "next/server";
import { getAppUrl } from "@/lib/app-url";
import { cronAuthorized } from "@/lib/cron-auth";
import {
  ensureInboundWebhook,
  gatewayInboundState,
  gatewayInboxReplay,
  smsGatewayConfig,
} from "@/lib/sms-gateway";

export const dynamic = "force-dynamic";

const HOURS = 8;

/**
 * Run by hand when fixers' replies stop arriving: logs what the gateway has
 * registered for incoming texts, registers our webhook again if it is gone,
 * and asks the phone to report the last hours' texts once more, so replies
 * that were missed are read and answered like fresh ones.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const config = smsGatewayConfig();
  const secret = process.env.SMS_INBOUND_SECRET?.trim();
  if (!config || !secret) return NextResponse.json({ ok: true, skipped: true });

  const appUrl = getAppUrl();
  const expected = `${appUrl}/api/sms/inbound?key=${encodeURIComponent(secret)}`;
  const before = await gatewayInboundState(config, expected);
  console.info("[sms inbox] state", JSON.stringify(before));

  let webhook = "error";
  try {
    webhook = await ensureInboundWebhook(appUrl);
  } catch (error) {
    console.error("[sms inbox] webhook", error);
  }
  console.info("[sms inbox] webhook", webhook);

  const now = new Date();
  const since = new Date(now.getTime() - HOURS * 3_600_000);
  const replays = [];
  for (const device of before.devices) {
    if (!device.id) continue;
    try {
      replays.push(await gatewayInboxReplay(config, device.id, since, now));
    } catch (error) {
      console.error("[sms inbox] replay", error);
    }
  }
  console.info("[sms inbox] replay", JSON.stringify(replays));
  return NextResponse.json({ ok: true, webhook, replays: replays.length });
}
