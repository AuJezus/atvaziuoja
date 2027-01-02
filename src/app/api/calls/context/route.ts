import { NextResponse } from "next/server";
import { isCallAgent } from "@/lib/ai-calls";
import { callerContext } from "@/lib/call-assistant";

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
  } | null;
  const caller = typeof body?.caller === "string" ? body.caller : null;
  return NextResponse.json(await callerContext(caller));
}
