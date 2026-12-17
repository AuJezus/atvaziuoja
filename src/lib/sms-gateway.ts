/**
 * SMS through the business phone itself: the "SMS Gateway for Android" app
 * (github.com/capcom6/android-sms-gateway) on the phone that holds the
 * business SIM. Texts come from the real business number and cost whatever
 * the SIM's plan charges, so this is preferred over Twilio when set up.
 */

import { createHash } from "node:crypto";

const CLOUD_URL = "https://api.sms-gate.app/3rdparty/v1";

export type SmsGatewayConfig = {
  url: string;
  user: string;
  password: string;
  /** 1-based SIM slot on a dual-SIM phone; the phone's default when unset. */
  sim?: number;
};

export function smsGatewayConfig(
  env: Record<string, string | undefined> = process.env,
): SmsGatewayConfig | null {
  const user = env.SMS_GATEWAY_USER?.trim();
  const password = env.SMS_GATEWAY_PASSWORD?.trim();
  if (!user || !password) return null;
  const sim = Number(env.SMS_GATEWAY_SIM);
  return {
    url: (env.SMS_GATEWAY_URL?.trim() || CLOUD_URL).replace(/\/+$/, ""),
    user,
    password,
    sim: Number.isInteger(sim) && sim >= 1 ? sim : undefined,
  };
}

/**
 * How a text waits in the phone's queue. The phone sends higher priorities
 * first; 100 and above also skip the app's own delays and limits. `sendAt`
 * holds a text back until that moment, which is how a round of texts is
 * spread out instead of leaving the phone in one burst.
 */
export type SmsQueueOptions = {
  priority?: number;
  sendAt?: Date;
  /** Our own id for the text (36 chars at most), to find it again later. */
  id?: string;
};

/** A customer waits for these: first in the queue, never delayed. */
export const SMS_PRIORITY_CUSTOMER = 100;
/** Job offers to fixers: ahead of any invitation still waiting. */
export const SMS_PRIORITY_JOB = 50;
/** Invitations: behind everything else. */
export const SMS_PRIORITY_INVITE = -10;

/**
 * Send times for a round of texts: the first after `firstMs`, each next one
 * a random `minGapMs`..`maxGapMs` later. The gateway refuses a time that is
 * not in the future, so `firstMs` should leave room for the request itself.
 */
export function spreadTimes(
  count: number,
  now: number,
  { firstMs, minGapMs, maxGapMs }: { firstMs: number; minGapMs: number; maxGapMs: number },
  random: () => number = Math.random,
) {
  const times: Date[] = [];
  let at = now + firstMs;
  for (let i = 0; i < count; i += 1) {
    times.push(new Date(at));
    at += minGapMs + Math.round(random() * (maxGapMs - minGapMs));
  }
  return times;
}

export function gatewayMessageRequest(
  config: SmsGatewayConfig,
  to: string,
  text: string,
  options: SmsQueueOptions = {},
) {
  return {
    url: `${config.url}/message`,
    init: {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
      },
      body: JSON.stringify({
        textMessage: { text },
        phoneNumbers: [to],
        ...(config.sim ? { simNumber: config.sim } : {}),
        ...(options.id ? { id: options.id } : {}),
        ...(options.priority ? { priority: options.priority } : {}),
        ...(options.sendAt ? { scheduleAt: options.sendAt.toISOString() } : {}),
      }),
    },
  };
}

/**
 * Hands one text to the phone's queue. True means the gateway took it; the
 * phone sends it when it is online, at the pace set in the app.
 */
export async function sendViaGateway(
  config: SmsGatewayConfig,
  to: string,
  text: string,
  options: SmsQueueOptions = {},
) {
  const { url, init } = gatewayMessageRequest(config, to, text, options);
  const res = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(
      `SMS gateway ${res.status}: ${(await res.text()).slice(0, 200)}`,
    );
  }
  return true;
}

/** What the app posts to our webhook when the phone receives a text. */
export function parseInboundSms(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const { event, payload } = body as {
    event?: unknown;
    payload?: { sender?: unknown; phoneNumber?: unknown; message?: unknown };
  };
  if (event !== "sms:received" || !payload) return null;
  const sender = payload.sender ?? payload.phoneNumber;
  if (typeof sender !== "string" || typeof payload.message !== "string") {
    return null;
  }
  return { sender, message: payload.message };
}

/** "STOP", "stop.", "Stop!" and the Lithuanian "nerašykit(e)" all count. */
export function isStopMessage(text: string) {
  const plain = text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, "")
    .trim();
  return (
    /^(stop|stabdyti|atsisakau)$/.test(plain) || /neberasyk|nerasyk/.test(plain)
  );
}

const INBOUND_WEBHOOK_ID = "atvaziuoja-inbound";

/**
 * Makes sure the phone reports received texts to /api/sms/inbound. Runs from
 * the daily crons, so nobody has to register the webhook by hand; it does
 * nothing once the gateway already has the right address.
 */
export async function ensureInboundWebhook(
  appUrl: string,
  env: Record<string, string | undefined> = process.env,
  selfTest: { to: string; text: string } | null = null,
) {
  const config = smsGatewayConfig(env);
  const secret = env.SMS_INBOUND_SECRET?.trim();
  if (!config || !secret || !appUrl.startsWith("https://")) return "skipped";

  const url = `${appUrl}/api/sms/inbound?key=${encodeURIComponent(secret)}`;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
  };
  const listed = await fetch(`${config.url}/webhooks`, {
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  if (!listed.ok) throw new Error(`SMS gateway webhooks ${listed.status}`);
  const hooks = (await listed.json()) as { id?: string; url?: string }[];
  if (
    Array.isArray(hooks) &&
    hooks.some((hook) => hook.id === INBOUND_WEBHOOK_ID && hook.url === url)
  ) {
    return "present";
  }
  // First connection: the phone texts its own number once. The text proves
  // sending works and from which SIM; its arrival proves replies reach us.
  // A failure here leaves the webhook unregistered, so the next run retries.
  if (selfTest) {
    await sendViaGateway(config, selfTest.to, selfTest.text);
  }
  const res = await fetch(`${config.url}/webhooks`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      id: INBOUND_WEBHOOK_ID,
      url,
      event: "sms:received",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(
      `SMS gateway webhook ${res.status}: ${(await res.text()).slice(0, 200)}`,
    );
  }
  return "registered";
}

/**
 * Once a text is processed the gateway keeps only the first 16 hex characters
 * of the SHA-256 of the number as we sent it (E.164).
 */
export function gatewayPhoneHash(phone: string) {
  return createHash("sha256").update(phone).digest("hex").slice(0, 16);
}

/** The gateway answers with a bare list; tolerate a wrapped one too. */
function listOf(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object") {
    for (const key of ["items", "messages", "devices", "data"]) {
      const inner = (body as Record<string, unknown>)[key];
      if (Array.isArray(inner)) return inner;
    }
  }
  return [];
}

export type GatewayReport = {
  /** Texts handed to the gateway in the window, by what became of them. */
  counts: Record<string, number>;
  total: number;
  /** `phone` is how the gateway keeps it: see `gatewayPhoneHash`. */
  failures: { id: string; phone: string; error: string }[];
  /** Ids of every text in the window, whatever became of it. */
  ids: string[];
  /** When the phone last talked to the gateway; null when unknown. */
  phoneLastSeen: Date | null;
};

/**
 * What the phone actually did with the texts we handed over: the gateway
 * accepting a text only queues it, the phone has to be online to send it.
 */
export async function gatewayReport(
  config: SmsGatewayConfig,
  since: Date,
  fetchFn: typeof fetch = fetch,
): Promise<GatewayReport> {
  const headers = {
    Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
  };
  const get = async (path: string) => {
    const res = await fetchFn(`${config.url}${path}`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`SMS gateway ${path.split("?")[0]} ${res.status}`);
    return (await res.json()) as unknown;
  };

  const messages = await get(
    `/messages?from=${encodeURIComponent(since.toISOString())}&limit=100`,
  );
  const counts: Record<string, number> = {};
  const failures: GatewayReport["failures"] = [];
  let total = 0;
  const ids: string[] = [];
  for (const message of listOf(messages)) {
    if (!message || typeof message !== "object") continue;
    const { id, state, recipients } = message as {
      id?: unknown;
      state?: unknown;
      recipients?: unknown;
    };
    const name = typeof state === "string" && state ? state : "Unknown";
    counts[name] = (counts[name] ?? 0) + 1;
    total += 1;
    const messageId = typeof id === "string" ? id : "";
    if (messageId) ids.push(messageId);
    if (name !== "Failed" || !Array.isArray(recipients)) continue;
    for (const recipient of recipients) {
      const { phoneNumber, error } = (recipient ?? {}) as {
        phoneNumber?: unknown;
        error?: unknown;
      };
      failures.push({
        id: messageId,
        phone: typeof phoneNumber === "string" ? phoneNumber : "?",
        error: typeof error === "string" && error ? error.slice(0, 120) : "?",
      });
    }
  }

  let phoneLastSeen: Date | null = null;
  try {
    const devices = await get("/devices");
    for (const device of listOf(devices)) {
      const seen = new Date(String((device as { lastSeen?: unknown })?.lastSeen));
      if (!Number.isNaN(seen.getTime()) && (!phoneLastSeen || seen > phoneLastSeen)) {
        phoneLastSeen = seen;
      }
    }
  } catch (error) {
    console.error("[sms gateway devices failed]", error);
  }
  return { counts, total, failures, ids, phoneLastSeen };
}

/** The report as a Telegram note for ops (Lithuanian). */
export function gatewayReportText(report: GatewayReport, now: Date, hours: number) {
  const labels: Record<string, string> = {
    Delivered: "pristatyta",
    Sent: "išsiųsta",
    Processed: "telefonas paėmė, dar siunčia",
    Pending: "laukia telefono",
    Failed: "nepavyko",
    Cancelled: "atšaukta",
  };
  const parts = Object.entries(report.counts)
    .sort((a, b) => b[1] - a[1])
    .map(([state, count]) => `${labels[state] ?? state}: ${count}`);
  const lines = [
    `📶 SMS per ${hours} val.: ${report.total}${parts.length ? ` (${parts.join(", ")})` : ""}`,
  ];
  if (report.phoneLastSeen) {
    const minutes = Math.round((now.getTime() - report.phoneLastSeen.getTime()) / 60_000);
    lines.push(
      minutes > 30
        ? `⚠️ Telefonas nesijungė ${minutes} min. Atidarykite SMS Gateway programėlę ir patikrinkite internetą.`
        : `Telefonas prisijungęs (prieš ${Math.max(0, minutes)} min.).`,
    );
  }
  if ((report.counts.Pending ?? 0) > 0 && !report.phoneLastSeen) {
    lines.push("⚠️ Yra neišsiųstų SMS: patikrinkite, ar programėlė telefone įjungta.");
  }
  for (const failure of report.failures.slice(0, 10)) {
    lines.push(`❌ ${failure.phone}: ${failure.error}`);
  }
  return lines.join("\n");
}
