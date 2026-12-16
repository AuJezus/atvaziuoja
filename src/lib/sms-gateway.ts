/**
 * SMS through the business phone itself: the "SMS Gateway for Android" app
 * (github.com/capcom6/android-sms-gateway) on the phone that holds the
 * business SIM. Texts come from the real business number and cost whatever
 * the SIM's plan charges, so this is preferred over Twilio when set up.
 */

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

export function gatewayMessageRequest(
  config: SmsGatewayConfig,
  to: string,
  text: string,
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
) {
  const { url, init } = gatewayMessageRequest(config, to, text);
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
