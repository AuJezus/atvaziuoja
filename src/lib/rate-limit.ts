import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import {
  RATE_LIMIT_BYPASS_COOKIE,
  RATE_LIMIT_BYPASS_HEADER,
} from "@/lib/rate-limit-bypass";

/**
 * Per-instance fixed-window rate limiting.
 *
 * The counters live in process memory, so serverless instances do not share
 * them: treat this as a cost ceiling per instance, not a global guarantee. It
 * is enough to stop the realistic threat here (a script hammering the Gemini
 * or postit.lt proxies) without pulling in Redis. Move `consume` onto a shared
 * store if the site ever runs wide enough for that gap to matter.
 */

export type RateRule = { limit: number; windowMs: number };

type Window = { count: number; resetAt: number };

const buckets = new Map<string, Window>();
/** Keys come from client IPs, so the map needs its own ceiling. */
const MAX_KEYS = 20_000;
const SWEEP_INTERVAL_MS = 60_000;
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < SWEEP_INTERVAL_MS && buckets.size < MAX_KEYS) return;
  lastSweep = now;

  for (const [key, window] of buckets) {
    if (window.resetAt <= now) buckets.delete(key);
  }

  // Still full of live windows — drop the oldest keys so a flood of unique
  // IPs cannot grow the map without bound.
  if (buckets.size >= MAX_KEYS) {
    const excess = buckets.size - Math.floor(MAX_KEYS * 0.8);
    let dropped = 0;
    for (const key of buckets.keys()) {
      if (dropped >= excess) break;
      buckets.delete(key);
      dropped += 1;
    }
  }
}

export type RateVerdict = { ok: boolean; retryAfterSec: number };

/**
 * Count one hit against every rule. Rules are checked before any is
 * incremented, so a request rejected by the hourly window does not also eat
 * the per-minute allowance.
 */
export function consume(key: string, rules: RateRule[]): RateVerdict {
  const now = Date.now();
  sweep(now);

  let blockedForMs = 0;
  for (const rule of rules) {
    const window = buckets.get(`${key}|${rule.windowMs}`);
    if (window && window.resetAt > now && window.count >= rule.limit) {
      blockedForMs = Math.max(blockedForMs, window.resetAt - now);
    }
  }
  if (blockedForMs > 0) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil(blockedForMs / 1000)),
    };
  }

  for (const rule of rules) {
    const bucketKey = `${key}|${rule.windowMs}`;
    const window = buckets.get(bucketKey);
    if (!window || window.resetAt <= now) {
      buckets.set(bucketKey, { count: 1, resetAt: now + rule.windowMs });
    } else {
      window.count += 1;
    }
  }
  return { ok: true, retryAfterSec: 0 };
}

/**
 * Best-effort client IP. `x-forwarded-for` is only trustworthy because Vercel
 * rewrites it at the edge; behind any other proxy verify it is not
 * client-settable before relying on it.
 */
export function clientIp(from: Headers): string {
  const forwarded = from.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return from.get("x-real-ip")?.trim() || "unknown";
}

function cookieValue(from: Headers, name: string): string | null {
  const raw = from.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join("="));
    } catch {
      return rest.join("=");
    }
  }
  return null;
}

function secretsMatch(provided: string, expected: string) {
  // Hash to fixed length so length mismatches cannot short-circuit the compare.
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/**
 * True when the request carries `RATE_LIMIT_BYPASS_KEY` via header or cookie.
 * The env value is server-only — an empty/unset key means bypass is impossible.
 */
export function hasRateLimitBypass(from: Headers): boolean {
  const expected = process.env.RATE_LIMIT_BYPASS_KEY?.trim();
  if (!expected) return false;

  const provided =
    from.get(RATE_LIMIT_BYPASS_HEADER)?.trim() ||
    cookieValue(from, RATE_LIMIT_BYPASS_COOKIE)?.trim() ||
    "";
  if (!provided) return false;
  return secretsMatch(provided, expected);
}

export function tooManyRequests(retryAfterSec: number) {
  return NextResponse.json(
    { error: "tooManyRequests" },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "Cache-Control": "no-store",
      },
    },
  );
}

/**
 * Route-handler guard: returns a 429 response to bail out with, or `null` when
 * the request is within budget (or carrying a valid bypass secret).
 */
export function rateLimit(
  request: Request,
  scope: string,
  rules: RateRule[],
): NextResponse | null {
  if (hasRateLimitBypass(request.headers)) return null;
  const verdict = consume(`${scope}:${clientIp(request.headers)}`, rules);
  return verdict.ok ? null : tooManyRequests(verdict.retryAfterSec);
}

/** Same budget check for Server Actions, which have no `Request` in scope. */
export async function rateLimitAction(
  scope: string,
  rules: RateRule[],
): Promise<RateVerdict> {
  const requestHeaders = await headers();
  if (hasRateLimitBypass(requestHeaders)) {
    return { ok: true, retryAfterSec: 0 };
  }
  return consume(`${scope}:${clientIp(requestHeaders)}`, rules);
}

export type JsonRead<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

function payloadTooLarge() {
  return NextResponse.json(
    { error: "payloadTooLarge" },
    { status: 413, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Read a JSON body while refusing to buffer more than `maxBytes`. The wizard
 * ships photos as inline data URLs, so these endpoints accept megabytes by
 * design — without a cap a single client could stream indefinitely into
 * memory.
 */
export async function readJsonBody<T>(
  request: Request,
  maxBytes: number,
): Promise<JsonRead<T>> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, response: payloadTooLarge() };
  }

  const body = request.body;
  let text = "";

  if (body) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) {
          await reader.cancel();
          return { ok: false, response: payloadTooLarge() };
        }
        text += decoder.decode(value, { stream: true });
      }
      text += decoder.decode();
    } catch {
      return {
        ok: false,
        response: NextResponse.json({ error: "invalidBody" }, { status: 400 }),
      };
    }
  } else {
    text = await request.text();
    if (text.length > maxBytes) {
      return { ok: false, response: payloadTooLarge() };
    }
  }

  try {
    return { ok: true, data: JSON.parse(text) as T };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "invalidBody" }, { status: 400 }),
    };
  }
}
