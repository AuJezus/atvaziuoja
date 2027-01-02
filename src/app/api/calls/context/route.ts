import { NextResponse } from "next/server";
import { callTestRole, isCallAgent } from "@/lib/ai-calls";
import { callerContext, testCallerContext } from "@/lib/call-assistant";

export const dynamic = "force-dynamic";

/**
 * The phone assistant asks who is calling. The answer covers only what
 * belongs to the calling number: see call-assistant.ts.
 */
export async function POST(request: Request) {
  if (!isCallAgent(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    caller?: unknown;
    test?: unknown;
  } | null;
  // A practice call by our own test caller gets made-up orders and jobs.
  const test = callTestRole(body?.test);
  if (test) return NextResponse.json(testCallerContext(test));
  const caller = typeof body?.caller === "string" ? body.caller : null;
  return NextResponse.json(await callerContext(caller));
}
