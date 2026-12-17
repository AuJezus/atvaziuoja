import assert from "node:assert/strict";
import { test } from "node:test";
import {
  gatewayMessageRequest,
  isStopMessage,
  parseInboundSms,
  smsGatewayConfig,
} from "./sms-gateway";

test("gateway is off without credentials", () => {
  assert.equal(smsGatewayConfig({}), null);
  assert.equal(smsGatewayConfig({ SMS_GATEWAY_USER: "a" }), null);
});

test("gateway request targets the cloud server with basic auth and SIM", () => {
  const config = smsGatewayConfig({
    SMS_GATEWAY_USER: "user",
    SMS_GATEWAY_PASSWORD: "pass",
    SMS_GATEWAY_SIM: "2",
  })!;
  const { url, init } = gatewayMessageRequest(config, "+37060000000", "Labas");
  assert.equal(url, "https://api.sms-gate.app/3rdparty/v1/message");
  assert.equal(
    init.headers.Authorization,
    `Basic ${Buffer.from("user:pass").toString("base64")}`,
  );
  assert.deepEqual(JSON.parse(init.body), {
    textMessage: { text: "Labas" },
    phoneNumbers: ["+37060000000"],
    simNumber: 2,
  });
});

test("SIM is left to the phone when not set", () => {
  const config = smsGatewayConfig({
    SMS_GATEWAY_USER: "u",
    SMS_GATEWAY_PASSWORD: "p",
    SMS_GATEWAY_URL: "https://example.test/api/",
  })!;
  const { url, init } = gatewayMessageRequest(config, "+37060000000", "x");
  assert.equal(url, "https://example.test/api/message");
  assert.equal("simNumber" in JSON.parse(init.body), false);
});

test("inbound webhook payload is read, other events ignored", () => {
  assert.deepEqual(
    parseInboundSms({
      event: "sms:received",
      payload: { sender: "+37061111111", message: "Stop" },
    }),
    { sender: "+37061111111", message: "Stop" },
  );
  assert.equal(parseInboundSms({ event: "sms:sent", payload: {} }), null);
  assert.equal(parseInboundSms(null), null);
});

test("stop replies are recognised, normal answers are not", () => {
  for (const text of [
    "STOP",
    "stop.",
    " Stop! ",
    "Neberašykite man",
    "nerasykit",
  ]) {
    assert.equal(isStopMessage(text), true, text);
  }
  for (const text of [
    "Taip, domina",
    "Kada sustosite prie namo?",
    "Non-stop dirbu",
  ]) {
    assert.equal(isStopMessage(text), false, text);
  }
});

test("webhook is registered once and left alone afterwards", async () => {
  const env = {
    SMS_GATEWAY_USER: "u",
    SMS_GATEWAY_PASSWORD: "p",
    SMS_INBOUND_SECRET: "s e",
  };
  const { ensureInboundWebhook } = await import("./sms-gateway");
  const hooks: { id: string; url: string }[] = [];
  const posts: string[] = [];
  const texts: string[] = [];
  const self = { to: "+37060000000", text: "ok" };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (_url: string, init?: RequestInit) => {
    if (init?.method === "POST" && String(_url).endsWith("/message")) {
      texts.push(String(init.body));
    } else if (init?.method === "POST") {
      posts.push(String(init.body));
      hooks.push(JSON.parse(String(init.body)));
    }
    return new Response(JSON.stringify(hooks), { status: 200 });
  }) as typeof fetch;
  try {
    assert.equal(
      await ensureInboundWebhook("http://localhost:3000", env),
      "skipped",
    );
    assert.equal(
      await ensureInboundWebhook("https://atvaziuoja.lt", env, self),
      "registered",
    );
    assert.equal(
      await ensureInboundWebhook("https://atvaziuoja.lt", env, self),
      "present",
    );
    assert.equal(posts.length, 1);
    assert.equal(texts.length, 1);
    assert.deepEqual(JSON.parse(texts[0]).phoneNumbers, ["+37060000000"]);
    assert.equal(
      JSON.parse(posts[0]).url,
      "https://atvaziuoja.lt/api/sms/inbound?key=s%20e",
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("the gateway report counts states, lists failures and the phone's last contact", async () => {
  const { gatewayReport, gatewayReportText } = await import("./sms-gateway");
  const asked: string[] = [];
  const now = new Date("2026-12-17T08:00:00Z");
  const fakeFetch = (async (url: string | URL | Request) => {
    asked.push(String(url));
    const body = String(url).includes("/devices")
      ? [{ id: "d1", lastSeen: "2026-12-17T07:10:00Z" }, { id: "d0", lastSeen: "2026-12-01T00:00:00Z" }]
      : [
          { id: "1", state: "Delivered", recipients: [{ phoneNumber: "+37060000001", state: "Delivered" }] },
          { id: "2", state: "Pending", recipients: [] },
          { id: "3", state: "Pending" },
          { id: "4", state: "Failed", recipients: [{ phoneNumber: "+37060000004", state: "Failed", error: "No service" }] },
        ];
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
  const report = await gatewayReport(
    { url: "https://gw.example/3rdparty/v1", user: "u", password: "p" },
    new Date("2026-12-16T08:00:00Z"),
    fakeFetch,
  );
  assert.match(asked[0], /\/messages\?from=2026-12-16T08%3A00%3A00\.000Z&limit=100$/);
  assert.deepEqual(report.counts, { Delivered: 1, Pending: 2, Failed: 1 });
  assert.equal(report.total, 4);
  assert.deepEqual(report.failures, [{ phone: "+37060000004", error: "No service" }]);
  const text = gatewayReportText(report, now, 24);
  assert.match(text, /SMS per 24 val\.: 4 \(laukia telefono: 2, pristatyta: 1, nepavyko: 1\)/);
  assert.match(text, /Telefonas nesijungė 50 min/);
  assert.match(text, /❌ \+37060000004: No service/);
});
