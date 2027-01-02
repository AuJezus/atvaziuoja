import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { wizardDrafts } from "@/db/schema";
import {
  callDraftValues,
  callFollowUpText,
  callSorryText,
  isCallAgent,
  parseCallResult,
  type CallFollowUp,
  type CallResult,
} from "@/lib/ai-calls";
import { getAppUrl } from "@/lib/app-url";
import { getPathname } from "@/i18n/navigation";
import { saveCall } from "@/lib/call-assistant";
import { notifyOpsAiCall, sendCallFollowUpSms } from "@/lib/notifications";
import { draftExpiresAt } from "@/lib/wizard-draft";

export const dynamic = "force-dynamic";

/**
 * The caller gets a text with a link to the request form, already holding
 * what the assistant wrote down. They correct what was misheard, pick the
 * exact address and send it; only then does it become a request.
 */
async function followUp(result: CallResult): Promise<CallFollowUp> {
  if (result.failed) {
    if (!result.caller) return "not-sent";
    try {
      const sent = await sendCallFollowUpSms(
        result.caller,
        callSorryText(`${getAppUrl()}/uzklausa`),
      );
      return sent ? "sent" : "not-sent";
    } catch (error) {
      console.error("[call sorry text failed]", error);
      return "not-sent";
    }
  }
  if (!result.job || !result.caller) return null;
  try {
    const id = nanoid(16);
    const now = new Date();
    await db.insert(wizardDrafts).values({
      id,
      step: 0,
      payload: {
        step: 0,
        values: callDraftValues(result.job, result.caller),
      },
      createdAt: now,
      updatedAt: now,
      expiresAt: draftExpiresAt(now),
    });
    const language = result.job.language ?? "lt";
    const link = `${getAppUrl()}${getPathname({ locale: language, href: "/uzklausa" })}?draft=${id}`;
    const sent = await sendCallFollowUpSms(
      result.caller,
      callFollowUpText(link, language),
    );
    return sent ? "sent" : "not-sent";
  } catch (error) {
    console.error("[call follow-up failed]", error);
    return "not-sent";
  }
}

/**
 * The AI call agent (call-agent/) reports every call it answered here; ops
 * get the caller's number, what they need and the conversation on Telegram,
 * and the caller gets the link to their form.
 */
export async function POST(request: Request) {
  if (!isCallAgent(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = parseCallResult(await request.json().catch(() => null));
  if (!result)
    return NextResponse.json({ error: "bad report" }, { status: 400 });
  await saveCall(result);
  // A practice call is kept for reading; nobody is texted or alerted.
  if (result.test) return NextResponse.json({ ok: true, followUp: null });
  const texted = await followUp(result);
  await notifyOpsAiCall(result, texted);
  return NextResponse.json({ ok: true, followUp: texted });
}
