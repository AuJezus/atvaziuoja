import assert from "node:assert/strict";
import { test } from "node:test";
import {
  gatewayMessageRequest,
  gatewayPhoneHash,
  isStopMessage,
  isYesMessage,
  isPersonSender,
  parseInboundSms,
  plainSms,
  smsParts,
  smsGatewayConfig,
  spreadTimes,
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
      ? [
          { id: "d1", lastSeen: "2026-12-17T07:10:00Z" },
          { id: "d0", lastSeen: "2026-12-01T00:00:00Z" },
        ]
      : [
          {
            id: "1",
            state: "Delivered",
            recipients: [{ phoneNumber: "+37060000001", state: "Delivered" }],
          },
          { id: "2", state: "Pending", recipients: [] },
          { id: "3", state: "Pending" },
          {
            id: "4",
            state: "Failed",
            recipients: [
              {
                phoneNumber: "+37060000004",
                state: "Failed",
                error: "No service",
              },
            ],
          },
        ];
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
  const report = await gatewayReport(
    { url: "https://gw.example/3rdparty/v1", user: "u", password: "p" },
    new Date("2026-12-16T08:00:00Z"),
    fakeFetch,
  );
  assert.match(
    asked[0],
    /\/messages\?from=2026-12-16T08%3A00%3A00\.000Z&limit=100$/,
  );
  assert.deepEqual(report.counts, { Delivered: 1, Pending: 2, Failed: 1 });
  assert.equal(report.total, 4);
  assert.deepEqual(report.failures, [
    { id: "4", phone: "+37060000004", error: "No service" },
  ]);
  assert.deepEqual(report.ids, ["1", "2", "3", "4"]);
  assert.equal(report.states["4"], "Failed");
  const text = gatewayReportText(report, now, 24);
  assert.match(
    text,
    /SMS per 24 val\.: 4 \(laukia telefono: 2, pristatyta: 1, nepavyko: 1\)/,
  );
  assert.match(text, /Telefonas nesijungė 50 min/);
  assert.match(text, /❌ \+37060000004: No service/);
});

test("a text can carry a queue priority and a send time", () => {
  const config = smsGatewayConfig({
    SMS_GATEWAY_USER: "u",
    SMS_GATEWAY_PASSWORD: "p",
  })!;
  const sendAt = new Date("2026-12-17T08:31:00.000Z");
  const { init } = gatewayMessageRequest(config, "+37060000000", "x", {
    priority: -10,
    sendAt,
  });
  assert.deepEqual(JSON.parse(init.body), {
    textMessage: { text: "x" },
    phoneNumbers: ["+37060000000"],
    priority: -10,
    scheduleAt: "2026-12-17T08:31:00.000Z",
  });
});

test("a round is spread one text at a time, 1 to 3 minutes apart", () => {
  const now = Date.UTC(2026, 11, 17, 8, 30);
  const gaps = { firstMs: 60_000, minGapMs: 60_000, maxGapMs: 180_000 };
  const times = spreadTimes(15, now, gaps).map((time) => time.getTime());
  assert.equal(times.length, 15);
  assert.equal(times[0], now + 60_000);
  for (let i = 1; i < times.length; i += 1) {
    const gap = times[i] - times[i - 1];
    assert.ok(gap >= 60_000 && gap <= 180_000, `gap ${gap}`);
  }
  assert.deepEqual(
    spreadTimes(3, now, gaps, () => 0).map((time) => time.getTime() - now),
    [60_000, 120_000, 180_000],
  );
});

test("a number is matched to the gateway's shortened hash", () => {
  assert.equal(gatewayPhoneHash("+37060000000").length, 16);
  assert.match(gatewayPhoneHash("+37060000000"), /^[0-9a-f]{16}$/);
});

test("a new round keeps a minute clear of texts already queued", () => {
  const now = Date.UTC(2026, 11, 17, 9, 0);
  const taken = [
    new Date(now + 70_000),
    new Date(now + 125_000),
    new Date(now + 600_000),
  ];
  const times = spreadTimes(
    4,
    now,
    { firstMs: 60_000, minGapMs: 60_000, maxGapMs: 120_000, taken },
    () => 0,
  ).map((time) => time.getTime());
  for (const time of times) {
    for (const other of taken) {
      assert.ok(Math.abs(other.getTime() - time) >= 60_000, `${time - now}`);
    }
  }
  for (let i = 1; i < times.length; i += 1) {
    assert.ok(times[i] - times[i - 1] >= 60_000);
  }
});

test("Lithuanian and English texts go out in the plain SMS alphabet", () => {
  const text = plainSms(
    "Atvažiuoja: radome meistrą jūsų užklausai. Kaina: 250–300 €. Patvirtinkite: https://atvaziuoja.lt/u/abc",
  );
  assert.equal(
    text,
    "Atvaziuoja: radome meistra jusu uzklausai. Kaina: 250-300 EUR. Patvirtinkite: https://atvaziuoja.lt/u/abc",
  );
  assert.equal(smsParts(text), 1);
  assert.equal(
    smsParts(
      "Atvažiuoja: radome meistrą jūsų užklausai. Kaina: 250–300 €. Patvirtinkite",
    ),
    2,
  );
  const russian = "Atvaziuoja: мы нашли мастера";
  assert.equal(plainSms(russian), russian);
});

test("texts to one number are found by number or by its hash", async () => {
  const { gatewayTextsTo, gatewayPhoneHash } = await import("./sms-gateway");
  const phone = "+37060000009";
  const fetchFn = (async () =>
    new Response(
      JSON.stringify([
        {
          id: "a",
          state: "Failed",
          recipients: [
            {
              phoneNumber: gatewayPhoneHash(phone),
              state: "Failed",
              error: "balance insufficient",
            },
          ],
          states: {
            Pending: "2026-12-17T08:41:00Z",
            Failed: "2026-12-17T08:41:30Z",
          },
        },
        {
          id: "b",
          state: "Delivered",
          recipients: [{ phoneNumber: phone, state: "Delivered" }],
          states: { Pending: "2026-12-17T09:05:00Z" },
        },
        {
          id: "c",
          state: "Sent",
          recipients: [{ phoneNumber: "+37060000001" }],
        },
      ]),
    )) as unknown as typeof fetch;
  const texts = await gatewayTextsTo(
    { url: "https://gw.test", user: "u", password: "p", sim: null } as never,
    phone,
    new Date("2026-12-17T00:00:00Z"),
    fetchFn,
  );
  assert.deepEqual(
    texts.map((text) => [text.id, text.state, text.error]),
    [
      ["b", "Delivered", null],
      ["a", "Failed", "balance insufficient"],
    ],
  );
});

test("a short agreeing reply is recognised, a refusal or a question is not", () => {
  for (const text of [
    "gerai",
    "Gerai.",
    "Taip, imu",
    "ok",
    "OK!",
    "Tinka",
    "да",
    "Хорошо",
  ]) {
    assert.equal(isYesMessage(text), true, text);
  }
  for (const text of [
    "ne",
    "Ne, aciu",
    "negaliu",
    "netinka",
    "Kiek mokate?",
    "STOP",
    "нет",
    "Gerai, bet pirma noriu suzinoti daugiau apie salygas, paskambinkite man rytoj po pietu",
  ]) {
    assert.equal(isYesMessage(text), false, text);
  }
});

test("only a full phone number counts as a person writing to us", () => {
  for (const sender of ["+37061111111", "861111111", "+370 611 11111"]) {
    assert.equal(isPersonSender(sender), true, sender);
  }
  for (const sender of [
    "Regitra",
    "Omniva",
    "EZYS",
    "Facebook",
    "+1888",
    "1685",
    "+1301",
  ]) {
    assert.equal(isPersonSender(sender), false, sender);
  }
});
