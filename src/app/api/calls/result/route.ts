import { NextResponse } from "next/server";
import { isCallAgent, parseCallResult } from "@/lib/ai-calls";
import { notifyOpsAiCall } from "@/lib/notifications";

export const dynamic = "force-dynamic";

/**
 * The AI call agent (call-agent/) reports every call it answered here; ops
 * get the caller's number, what they need and the conversation on Telegram.
 */
export async function POST(request: Request) {
  if (!isCallAgent(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = parseCallResult(await request.json().catch(() => null));
  if (!result) return NextResponse.json({ error: "bad report" }, { status: 400 });
  await notifyOpsAiCall(result);
  return NextResponse.json({ ok: true });
}
