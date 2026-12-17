import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { notifyOpsInboundSms } from "@/lib/notifications";
import { leadNameByPhone, stopLeadByPhone } from "@/lib/pro/lead-invites";
import { answerYesReply } from "@/lib/pro/lead-offers";
import {
  isStopMessage,
  isYesMessage,
  parseInboundSms,
} from "@/lib/sms-gateway";

export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.SMS_INBOUND_SECRET;
  if (!secret) return false;
  const given = Buffer.from(new URL(request.url).searchParams.get("key") ?? "");
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * The business phone reports every text it receives here (webhook of the
 * SMS gateway app). "STOP" ends all texts to that number, a bare "gerai"
 * from a fixer lead gets the link once more, and everything is
 * passed on to ops on Telegram so a fixer's answer is never missed.
 */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const sms = parseInboundSms(await request.json().catch(() => null));
  if (!sms) return NextResponse.json({ ok: true, ignored: true });

  const stop = isStopMessage(sms.message);
  const who = stop
    ? await stopLeadByPhone(sms.sender)
    : await leadNameByPhone(sms.sender);
  // "Gerai" by text instead of the link: send the link once more.
  let answered: string | null = null;
  if (!stop && who !== null && isYesMessage(sms.message)) {
    try {
      answered = await answerYesReply(sms.sender);
    } catch (error) {
      console.error("[sms inbound] yes reply failed", error);
    }
  }
  await notifyOpsInboundSms(
    sms.sender,
    sms.message,
    who,
    stop && who !== null,
    answered,
  );
  return NextResponse.json({ ok: true, stopped: stop && who !== null });
}
