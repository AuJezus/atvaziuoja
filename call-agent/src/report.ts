/** What the caller needs, as saved by the assistant during the call. */
export type SavedJob = {
  problem: string;
  address?: string | undefined;
  when?: string | undefined;
  name?: string | undefined;
  note?: string | undefined;
  language?: 'lt' | 'en' | 'ru' | undefined;
};

export type CallLine = { who: 'caller' | 'ai'; text: string };

/** Something the assistant did for the caller or passed on to the team. */
export type CallAction = { kind: string; text: string };

export type CallReport = {
  caller: string | null;
  seconds: number;
  job: SavedJob | null;
  actions: CallAction[];
  transcript: CallLine[];
  problem: string | null;
  /** Set for a practice call by our own test caller: who it pretends to be. */
  test: TestRole | null;
  /** True when the assistant could not talk and the caller got the recorded message. */
  failed: boolean;
};

export const TEST_ROLES = ['unknown', 'customer', 'fixer', 'lead'] as const;
export type TestRole = (typeof TEST_ROLES)[number];

/**
 * A practice call is started by us with dispatch metadata {"test":"<role>"}.
 * Phone calls never carry it, so a real caller cannot switch this on.
 */
export function testRoleOf(metadata: string | undefined): TestRole | null {
  if (!metadata) return null;
  try {
    const role = (JSON.parse(metadata) as { test?: unknown }).test;
    return TEST_ROLES.find((known) => known === role) ?? null;
  } catch {
    return null;
  }
}

/** A phone caller's number comes from the SIP participant's attributes. */
export function callerNumber(attributes: Record<string, string> | undefined): string | null {
  const raw = attributes?.['sip.phoneNumber']?.trim();
  if (!raw) return null;
  const digits = raw.replace(/[^\d+]/g, '');
  return /^\+?\d{5,15}$/.test(digits) ? digits : null;
}

/** Chat history items reduced to who said what; tool calls and empty turns are dropped. */
export function transcriptOf(
  items: readonly { type?: string; role?: string; textContent?: string | undefined }[],
): CallLine[] {
  const lines: CallLine[] = [];
  for (const item of items) {
    if (item.type !== 'message') continue;
    const text = item.textContent?.trim();
    if (!text) continue;
    if (item.role === 'user') lines.push({ who: 'caller', text });
    else if (item.role === 'assistant') lines.push({ who: 'ai', text });
  }
  return lines;
}

type Fetch = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number }>;

/**
 * Sends the report to the site, which passes it to ops on Telegram. Retries
 * once; never throws, because a lost note must not crash the call's cleanup.
 */
export async function sendReport(
  report: CallReport,
  env: Record<string, string | undefined> = process.env,
  fetchFn: Fetch = fetch,
): Promise<boolean> {
  const url = env.SITE_URL?.trim().replace(/\/$/, '');
  const secret = env.AI_CALL_SECRET?.trim();
  if (!url || !secret) {
    console.error('[call report skipped] SITE_URL or AI_CALL_SECRET is not set');
    return false;
  }
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetchFn(`${url}/api/calls/result`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
        body: JSON.stringify(report),
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) return true;
      console.error('[call report failed]', res.status);
      // A refused report will be refused again.
      if (res.status >= 400 && res.status < 500) return false;
    } catch (error) {
      console.error('[call report failed]', error);
    }
  }
  return false;
}

/**
 * Asks the site something about the caller or has it act for them. The
 * caller's number comes from the phone network, never from the conversation.
 * Returns null when the site cannot be reached, so the call carries on.
 */
export async function askSite(
  path: 'context' | 'action',
  body: Record<string, unknown>,
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof fetch = fetch,
): Promise<Record<string, unknown> | null> {
  const url = env.SITE_URL?.trim().replace(/\/$/, '');
  const secret = env.AI_CALL_SECRET?.trim();
  if (!url || !secret) return null;
  try {
    const res = await fetchFn(`${url}/api/calls/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch (error) {
    console.error('[site call failed]', path, error);
    return null;
  }
}

/** A practice call may name the voice model to try: {"test":"...","model":"gemini-..."}. */
export function testModelOf(metadata: string | undefined): string | null {
  if (!testRoleOf(metadata)) return null;
  try {
    const model = (JSON.parse(metadata!) as { model?: unknown }).model;
    return typeof model === 'string' && /^gemini-[\w.-]{3,60}$/.test(model) ? model : null;
  } catch {
    return null;
  }
}
