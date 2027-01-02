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

/** No two queued texts leave the phone closer together than this. */
const SMS_CLEAR_MS = 60_000;

/**
 * Send times for a round of texts: the first after `firstMs`, each next one
 * a random `minGapMs`..`maxGapMs` later. A time that would fall within a
 * minute of a text already waiting in the queue (`taken`) moves to a minute
 * after it, so rounds of different kinds never overlap. The gateway refuses
 * a time that is not in the future, so `firstMs` should leave room for the
 * request itself.
 */
export function spreadTimes(
  count: number,
  now: number,
  {
    firstMs,
    minGapMs,
    maxGapMs,
    taken = [],
  }: { firstMs: number; minGapMs: number; maxGapMs: number; taken?: Date[] },
  random: () => number = Math.random,
) {
  const busy = taken.map((time) => time.getTime()).sort((x, y) => x - y);
  const times: Date[] = [];
  let at = now + firstMs;
  for (let i = 0; i < count; i += 1) {
    // Sorted, so one pass is enough: a move forward only meets later texts.
    for (const other of busy) {
      if (Math.abs(other - at) < SMS_CLEAR_MS) at = other + SMS_CLEAR_MS;
    }
    times.push(new Date(at));
    at += minGapMs + Math.round(random() * (maxGapMs - minGapMs));
  }
  return times;
}

/**
 * When the texts still waiting in the phone's queue are due. Best effort:
 * an unreachable gateway gives an empty list and the caller sends anyway.
 */
export async function gatewayQueuedTimes(
  config: SmsGatewayConfig,
  now = Date.now(),
  fetchFn: typeof fetch = fetch,
) {
  try {
    const res = await fetchFn(
      `${config.url}/messages?state=Pending&limit=100`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
        },
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!res.ok) throw new Error(`SMS gateway messages ${res.status}`);
    const times: Date[] = [];
    for (const message of listOf(await res.json())) {
      const due = new Date(
        String((message as { scheduleAt?: unknown })?.scheduleAt),
      );
      if (!Number.isNaN(due.getTime()) && due.getTime() > now - SMS_CLEAR_MS) {
        times.push(due);
      }
    }
    return times;
  } catch (error) {
    console.error("[sms gateway queue failed]", error);
    return [];
  }
}

/**
 * A text in the plain SMS alphabet: no accents, no "€", no typographic
 * quotes or dashes. One accented letter turns the whole text into Unicode,
 * which holds 70 characters per part instead of 160, so a short Lithuanian
 * text became two or three paid parts (and Ežys refused them for lack of
 * balance). Cyrillic has no plain form and is left as it is.
 */
export function plainSms(text: string) {
  if (/[\u0400-\u04ff]/.test(text)) return text;
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s*\u20ac/g, " EUR")
    .replace(/[\u201e\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7e\n]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** How many SMS parts a text takes (plain: 160, or 153 each when split). */
export function smsParts(text: string) {
  const unicode = /[^\x20-\x7e\n]/.test(text);
  const [single, multi] = unicode ? [70, 67] : [160, 153];
  return text.length <= single ? 1 : Math.ceil(text.length / multi);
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

/**
 * Whether a received text can be from a customer or a fixer at all: only a
 * full phone number can. Sender names (banks, parcel lockers, login codes)
 * and short codes are somebody's private post on the same phone, so they
 * are neither stored nor passed on.
 */
export function isPersonSender(sender: string) {
  const trimmed = sender.trim();
  if (/[a-z]/i.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 9 && digits.length <= 15;
}

/** What the app posts when a text of ours could not be sent. */
export function parseFailedSms(body: unknown) {
  if (!body || typeof body !== "object") return null;
  const { event, payload } = body as {
    event?: unknown;
    payload?: { messageId?: unknown; recipient?: unknown; reason?: unknown };
  };
  if (event !== "sms:failed" || !payload) return null;
  if (typeof payload.messageId !== "string" || !payload.messageId) return null;
  return {
    id: payload.messageId,
    phone: typeof payload.recipient === "string" ? payload.recipient : "?",
    error:
      typeof payload.reason === "string" && payload.reason
        ? payload.reason.slice(0, 120)
        : "?",
  };
}

/**
 * The operator's own text saying the SIM account is empty ("Jūsų sąskaitoje
 * nepakanka pinigų"). It arrives like any other text.
 */
export function isBalanceWarning(text: string) {
  const plain = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return (
    /nepakanka (pinigu|lesu|kredito)/.test(plain) ||
    /(likutis|saskaitos likutis) (yra )?(nepakankamas|per mazas)/.test(plain) ||
    /insufficient (funds|balance|credit)/.test(plain) ||
    /papildykite (savo )?saskaita/.test(plain)
  );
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

const YES_WORDS = new Set([
  "gerai",
  "taip",
  "ok",
  "okay",
  "okey",
  "imu",
  "imsiu",
  "paimsiu",
  "tinka",
  "galiu",
  "galiu",
  "sutinku",
  "domina",
  "noriu",
  "yes",
  "da",
  "ага",
  "да",
  "хорошо",
  "ок",
  "беру",
  "согласен",
]);
const NO_WORDS = new Set(["ne", "no", "нет", "не"]);

/**
 * A short reply that agrees ("gerai", "taip, imu", "ok") instead of using
 * the link. Anything long, or with a "no" in it, is left for a person.
 */
export function isYesMessage(text: string) {
  if (text.length > 60) return false;
  const words = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z\u0400-\u04ff]+/)
    .filter(Boolean);
  if (words.some((word) => NO_WORDS.has(word))) return false;
  return words.some((word) => YES_WORDS.has(word));
}

/** True when the gateway already holds a text under this id of ours. */
export async function gatewayHasMessage(
  config: SmsGatewayConfig,
  id: string,
  fetchFn: typeof fetch = fetch,
) {
  const res = await fetchFn(
    `${config.url}/messages/${encodeURIComponent(id)}`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
      },
      signal: AbortSignal.timeout(15_000),
    },
  );
  return res.ok;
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

/** Other things the phone tells the same address about. */
const EVENT_WEBHOOKS = [
  { id: "atvaziuoja-failed", event: "sms:failed" },
  { id: "atvaziuoja-ping", event: "system:ping" },
] as const;

/**
 * Registers the webhooks for failed texts and the phone's pings, next to
 * the one for received texts. Does nothing once they are there. Returns the
 * ids it registered.
 */
export async function ensureEventWebhooks(
  appUrl: string,
  env: Record<string, string | undefined> = process.env,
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
  const hooks = listOf(await listed.json()) as { id?: string; url?: string }[];
  const registered: string[] = [];
  for (const wanted of EVENT_WEBHOOKS) {
    if (hooks.some((hook) => hook.id === wanted.id && hook.url === url)) {
      continue;
    }
    const res = await fetch(`${config.url}/webhooks`, {
      method: "POST",
      headers,
      body: JSON.stringify({ ...wanted, url }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(
        `SMS gateway webhook ${wanted.event} ${res.status}: ${(await res.text()).slice(0, 200)}`,
      );
    }
    registered.push(wanted.id);
  }
  return registered;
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
  /** State of each text by id (Pending, Processed, Sent, Delivered, Failed). */
  states: Record<string, string>;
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
    if (!res.ok)
      throw new Error(`SMS gateway ${path.split("?")[0]} ${res.status}`);
    return (await res.json()) as unknown;
  };

  const messages = await get(
    `/messages?from=${encodeURIComponent(since.toISOString())}&limit=100`,
  );
  const counts: Record<string, number> = {};
  const failures: GatewayReport["failures"] = [];
  let total = 0;
  const ids: string[] = [];
  const states: Record<string, string> = {};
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
    if (messageId) {
      ids.push(messageId);
      states[messageId] = name;
    }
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
      const seen = new Date(
        String((device as { lastSeen?: unknown })?.lastSeen),
      );
      if (
        !Number.isNaN(seen.getTime()) &&
        (!phoneLastSeen || seen > phoneLastSeen)
      ) {
        phoneLastSeen = seen;
      }
    }
  } catch (error) {
    console.error("[sms gateway devices failed]", error);
  }
  return { counts, total, failures, ids, states, phoneLastSeen };
}

/** The report as a Telegram note for ops (Lithuanian). */
export function gatewayReportText(
  report: GatewayReport,
  now: Date,
  hours: number,
) {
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
    const minutes = Math.round(
      (now.getTime() - report.phoneLastSeen.getTime()) / 60_000,
    );
    lines.push(
      minutes > 30
        ? `⚠️ Telefonas nesijungė ${minutes} min. Atidarykite SMS Gateway programėlę ir patikrinkite internetą.`
        : `Telefonas prisijungęs (prieš ${Math.max(0, minutes)} min.).`,
    );
  }
  if ((report.counts.Pending ?? 0) > 0 && !report.phoneLastSeen) {
    lines.push(
      "⚠️ Yra neišsiųstų SMS: patikrinkite, ar programėlė telefone įjungta.",
    );
  }
  for (const failure of report.failures.slice(0, 10)) {
    lines.push(`❌ ${failure.phone}: ${failure.error}`);
  }
  return lines.join("\n");
}

export type GatewayText = {
  id: string;
  /** Pending, Processed, Sent, Delivered or Failed. */
  state: string;
  /** Why the phone could not send it, when it failed. */
  error: string | null;
  at: Date | null;
};

/**
 * The texts handed to the gateway for one number since `since`, newest
 * first, with what the phone did with each. The gateway keeps the full
 * number only until a text is processed, then a hash of it.
 */
export async function gatewayTextsTo(
  config: SmsGatewayConfig,
  phone: string,
  since: Date,
  fetchFn: typeof fetch = fetch,
): Promise<GatewayText[]> {
  const res = await fetchFn(
    `${config.url}/messages?from=${encodeURIComponent(since.toISOString())}&limit=100`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
      },
      signal: AbortSignal.timeout(15_000),
    },
  );
  if (!res.ok) throw new Error(`SMS gateway messages ${res.status}`);
  const wanted = new Set([phone, gatewayPhoneHash(phone)]);
  const texts: GatewayText[] = [];
  for (const message of listOf(await res.json())) {
    if (!message || typeof message !== "object") continue;
    const { id, state, recipients, states } = message as {
      id?: unknown;
      state?: unknown;
      recipients?: unknown;
      states?: Record<string, unknown>;
    };
    if (!Array.isArray(recipients)) continue;
    const mine = recipients.find(
      (entry) =>
        entry &&
        typeof entry === "object" &&
        wanted.has(String((entry as { phoneNumber?: unknown }).phoneNumber)),
    ) as { state?: unknown; error?: unknown } | undefined;
    if (!mine) continue;
    const stamps = Object.values(states ?? {})
      .map((value) => new Date(String(value)).getTime())
      .filter((value) => !Number.isNaN(value));
    texts.push({
      id: typeof id === "string" ? id : "",
      state: String(mine.state ?? state ?? "Unknown"),
      error:
        typeof mine.error === "string" && mine.error
          ? mine.error.slice(0, 160)
          : null,
      at: stamps.length ? new Date(Math.min(...stamps)) : null,
    });
  }
  return texts.sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
}

/**
 * What the gateway has on record for receiving texts: which webhooks are
 * registered (never the key in the address) and which phones it knows.
 * For checking by hand when replies stop arriving.
 */
export async function gatewayInboundState(
  config: SmsGatewayConfig,
  expectedUrl: string,
) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
  };
  const [hooksRes, devicesRes] = await Promise.all([
    fetch(`${config.url}/webhooks`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    }),
    fetch(`${config.url}/devices`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    }),
  ]);
  const hooks = hooksRes.ok ? listOf(await hooksRes.json()) : [];
  const devices = devicesRes.ok ? listOf(await devicesRes.json()) : [];
  return {
    hooksStatus: hooksRes.status,
    hooks: hooks.map((raw) => {
      const hook = raw as {
        id?: string;
        url?: string;
        event?: string;
        deviceId?: string;
      };
      let where = "";
      try {
        const parsed = new URL(hook.url ?? "");
        where = parsed.host + parsed.pathname;
      } catch {}
      return {
        id: hook.id ?? null,
        event: hook.event ?? null,
        where,
        ours: hook.url === expectedUrl,
        device: hook.deviceId ?? null,
      };
    }),
    devices: devices.map((raw) => {
      const device = raw as { id?: string; name?: string; lastSeen?: string };
      return {
        id: device.id ?? "",
        name: device.name ?? null,
        lastSeen: device.lastSeen ?? null,
      };
    }),
  };
}

/**
 * Ask a phone to report once more every text it received in a period. Each
 * one arrives at the inbound webhook like a fresh text.
 */
export async function gatewayInboxReplay(
  config: SmsGatewayConfig,
  deviceId: string,
  since: Date,
  until: Date,
) {
  const res = await fetch(`${config.url}/messages/inbox/export`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${config.user}:${config.password}`).toString("base64")}`,
    },
    body: JSON.stringify({
      deviceId,
      since: since.toISOString(),
      until: until.toISOString(),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  return { status: res.status, body: (await res.text()).slice(0, 200) };
}
