/**
 * Test setup for the job flow: a throw-away SQLite database with the real
 * migrations, and fake providers (SMS gateway, Resend, Telegram) behind
 * `fetch`, so a whole request -> offer -> accept -> confirm run can be checked
 * without texting or emailing anyone. Import this file FIRST in a test: it
 * sets the environment before `@/db` opens the database.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "atvaziuoja-test-"));
Object.assign(process.env, {
  DATABASE_URL: `file:${path.join(dir, "test.db")}`,
  NEXT_PUBLIC_APP_URL: "https://atvaziuoja.test",
  SMS_GATEWAY_URL: "https://gateway.test/v1",
  SMS_GATEWAY_USER: "user",
  SMS_GATEWAY_PASSWORD: "password",
  SMS_INBOUND_SECRET: "inbound-secret",
  TELEGRAM_BOT_TOKEN: "bot-token",
  TELEGRAM_CHAT_ID: "1",
  RESEND_API_KEY: "re_test",
  RESEND_FROM_EMAIL: "Test <test@atvaziuoja.test>",
  SMS_PLAN_ALLOWANCE: "0",
});
for (const name of [
  "DATABASE_AUTH_TOKEN",
  "NEXT_PUBLIC_POSTHOG_KEY",
  "TWILIO_ACCOUNT_SID",
  "GEMINI_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "SMS_GATEWAY_SIM",
  "LEAD_SMS_PER_REQUEST",
  "LEAD_SMS_MONTHLY_CAP",
  "CUSTOMER_OFFERS_AUTO",
  "LEAD_SMS_FALLBACK",
  "LEAD_SMS_FALLBACK_WAVES",
  "WATCHDOG_PHONE_OFFLINE_MIN",
  "CLOSEOUT_ASKS",
  "REVIEW_REQUESTS_AUTO",
]) {
  delete process.env[name];
}

export type FakeText = {
  id: string;
  to: string;
  text: string;
  priority: number | null;
  scheduleAt: Date | null;
  /** Pending, Processed, Sent, Delivered or Failed; a test may change it. */
  state: string;
  error: string | null;
  at: Date;
};
export type FakeEmail = { to: string; subject: string; html: string };

/** Everything the code under test handed to a provider. */
export const outbox = {
  texts: [] as FakeText[],
  emails: [] as FakeEmail[],
  telegram: [] as string[],
  /** Hosts that were called but are not one of the fakes. */
  unexpected: [] as string[],
};

/** Switches that make a provider misbehave. */
export const providers = {
  /** The gateway answers 500: the phone's queue cannot be reached. */
  gatewayDown: false,
  /** Resend rejects every email with this message. */
  emailError: null as string | null,
  /** When the phone last talked to the gateway; null = no phone known. */
  phoneLastSeen: new Date() as Date | null,
};

export function resetOutbox() {
  outbox.texts.length = 0;
  outbox.emails.length = 0;
  outbox.telegram.length = 0;
  outbox.unexpected.length = 0;
  providers.gatewayDown = false;
  providers.emailError = null;
  providers.phoneLastSeen = new Date();
  webhooks.length = 0;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

let counter = 0;
/** Webhooks registered at the fake gateway. */
export const webhooks: { id: string; url: string; event: string }[] = [];

async function fakeGateway(url: URL, init: RequestInit | undefined) {
  if (providers.gatewayDown) return json({ message: "down" }, 500);
  const route = url.pathname.replace(/^\/v1/, "");
  const method = init?.method ?? "GET";
  if (route === "/message" && method === "POST") {
    const body = JSON.parse(String(init?.body)) as {
      id?: string;
      textMessage: { text: string };
      phoneNumbers: string[];
      priority?: number;
      scheduleAt?: string;
    };
    const id = body.id ?? `m${(counter += 1)}`;
    if (outbox.texts.some((text) => text.id === id)) {
      return json({ message: "duplicate id" }, 409);
    }
    outbox.texts.push({
      id,
      to: body.phoneNumbers[0],
      text: body.textMessage.text,
      priority: body.priority ?? null,
      scheduleAt: body.scheduleAt ? new Date(body.scheduleAt) : null,
      state: "Pending",
      error: null,
      at: new Date(),
    });
    return json({ id, state: "Pending" }, 202);
  }
  if (route === "/messages") {
    const state = url.searchParams.get("state");
    const from = url.searchParams.get("from");
    return json(
      outbox.texts
        .filter((text) => !state || text.state === state)
        .filter((text) => !from || text.at >= new Date(from))
        .map((text) => ({
          id: text.id,
          state: text.state,
          scheduleAt: text.scheduleAt?.toISOString(),
          recipients: [
            { phoneNumber: text.to, state: text.state, error: text.error },
          ],
          states: { Pending: text.at.toISOString() },
        })),
    );
  }
  if (route.startsWith("/messages/")) {
    const id = decodeURIComponent(route.slice("/messages/".length));
    const found = outbox.texts.find((text) => text.id === id);
    return found ? json({ id, state: found.state }) : json({}, 404);
  }
  if (route === "/devices") {
    return json(
      providers.phoneLastSeen
        ? [
            {
              id: "phone-1",
              name: "Test phone",
              lastSeen: providers.phoneLastSeen.toISOString(),
            },
          ]
        : [],
    );
  }
  if (route === "/webhooks") {
    if (method === "POST") {
      webhooks.push(
        JSON.parse(String(init?.body)) as (typeof webhooks)[number],
      );
      return json({}, 201);
    }
    return json(webhooks);
  }
  return json({}, 404);
}

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(
    typeof input === "string" || input instanceof URL ? input : input.url,
  );
  if (url.host === "gateway.test") return fakeGateway(url, init);
  if (url.host === "api.telegram.org") {
    outbox.telegram.push(
      String((JSON.parse(String(init?.body)) as { text?: string }).text),
    );
    return json({ ok: true });
  }
  if (url.host === "api.resend.com") {
    if (providers.emailError) {
      return json(
        {
          statusCode: 403,
          name: "validation_error",
          message: providers.emailError,
        },
        403,
      );
    }
    const body = JSON.parse(String(init?.body)) as {
      to: string | string[];
      subject: string;
      html: string;
    };
    outbox.emails.push({
      to: Array.isArray(body.to) ? body.to[0] : body.to,
      subject: body.subject,
      html: body.html,
    });
    return json({ id: `e${(counter += 1)}` });
  }
  // Nothing in a test may reach the real network.
  outbox.unexpected.push(url.host);
  return json({ error: "blocked in tests" }, 599);
}) as typeof fetch;

/** Creates the tables. Call once, before the first test. */
export async function migrateTestDb() {
  const { migrate } = await import("drizzle-orm/libsql/migrator");
  const { db } = await import("@/db");
  await migrate(db, { migrationsFolder: "drizzle" });
}

/** 2026-12-16 12:00 in Vilnius, a Wednesday inside texting hours. */
export const NOON = Date.UTC(2026, 11, 16, 10, 0);
/** 2026-12-16 23:30 in Vilnius: nobody is texted. */
export const NIGHT = Date.UTC(2026, 11, 16, 21, 30);
