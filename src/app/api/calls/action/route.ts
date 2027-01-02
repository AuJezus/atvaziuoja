import { NextResponse } from "next/server";
import { callTestRole, isCallAgent } from "@/lib/ai-calls";
import { callerLink } from "@/lib/call-assistant";
import { notifyOpsCallRequest, sendCallFollowUpSms } from "@/lib/notifications";

export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * What the phone assistant does for a caller during a call:
 * - "link": texts the caller's own order page or account link to the number
 *   already on file for it;
 * - "pass": hands a request the assistant must not settle itself
 *   (cancellation, complaint, money, anything unclear) to ops at once.
 */
export async function POST(request: Request) {
  if (!isCallAgent(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const caller = text(body?.caller, 40) || null;
  const kind = text(body?.kind, 20);

  // A practice call: answer as the real thing would, send nothing.
  const test = callTestRole(body?.test);
  if (test) {
    if (kind === "link") {
      return test === "customer" || test === "fixer"
        ? NextResponse.json({ ok: true, reason: null })
        : NextResponse.json({ ok: false, reason: "nothing-found" });
    }
    return NextResponse.json({ ok: kind === "pass" });
  }

  if (kind === "link") {
    const link = await callerLink(caller, text(body?.code, 20) || null);
    if (!link) return NextResponse.json({ ok: false, reason: "nothing-found" });
    const sent = await sendCallFollowUpSms(link.to, link.text);
    return NextResponse.json({ ok: sent, reason: sent ? null : "not-sent" });
  }
  if (kind === "pass") {
    const topic = text(body?.topic, 40) || "kita";
    const message = text(body?.text, 600);
    if (!message) return NextResponse.json({ ok: false, reason: "empty" });
    await notifyOpsCallRequest(caller, topic, message);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "unknown kind" }, { status: 400 });
}
