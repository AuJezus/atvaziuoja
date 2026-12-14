import { NextResponse } from "next/server";
import { handleMcpMessage } from "@/lib/admin-mcp";
import { isAdminApiToken } from "@/lib/admin-service";
import { clientIp, consume } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Wrong-token attempts per IP; the token is 48 hex chars, so this is plenty. */
const BAD_TOKEN_RULES = [{ limit: 10, windowMs: 10 * 60_000 }];
const MAX_BODY_BYTES = 200_000;

type Context = { params: Promise<{ token: string }> };

/**
 * Remote admin for AI assistants: a stateless MCP server (Streamable HTTP,
 * JSON responses). The secret is the last path segment because claude.ai
 * custom connectors take a URL and nothing else; treat the whole URL as a
 * password. Changing ADMIN_PASSWORD changes the URL.
 */
async function authorize(request: Request, context: Context) {
  const { token } = await context.params;
  if (isAdminApiToken(token)) return null;
  const verdict = consume(
    `mcp-bad:${clientIp(request.headers)}`,
    BAD_TOKEN_RULES,
  );
  return NextResponse.json(
    { error: "not found" },
    { status: verdict.ok ? 404 : 429 },
  );
}

export async function POST(request: Request, context: Context) {
  const denied = await authorize(request, context);
  if (denied) return denied;

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "too large" }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      },
      { status: 400 },
    );
  }

  const messages = Array.isArray(body) ? body : [body];
  const replies = [];
  for (const message of messages) {
    const reply = await handleMcpMessage(message ?? {});
    if (reply) replies.push(reply);
  }

  // Only notifications: acknowledged with no body, as the transport requires.
  if (replies.length === 0) return new NextResponse(null, { status: 202 });
  return NextResponse.json(Array.isArray(body) ? replies : replies[0]);
}

/** No server-initiated stream and no sessions to end. */
export async function GET(request: Request, context: Context) {
  const denied = await authorize(request, context);
  if (denied) return denied;
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}

export const DELETE = GET;
