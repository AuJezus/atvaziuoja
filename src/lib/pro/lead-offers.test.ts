import assert from "node:assert/strict";
import { test } from "node:test";
import type { FixerLead, Request } from "../../db/schema";
import {
  LEAD_REST_MS,
  SMS_SEGMENT,
  fitJob,
  nextRetry,
  retryId,
  yesReplyText,
  leadSmsText,
  pickLeadsForOffer,
  withinSmsHours,
} from "./lead-offers";

const NOW = Date.UTC(2026, 11, 16, 10, 0); // 12:00 in Vilnius

const lead = (id: string, over: Partial<FixerLead> = {}) =>
  ({
    id,
    name: `Meistras ${id}`,
    phone: `+3706000000${id.length}`,
    trades: ["meistras"],
    onlyProblems: null,
    status: "new",
    unanswered: 0,
    lastSmsAt: null,
    ...over,
  }) as FixerLead;

const request = {
  category: "meistras",
  problems: ["tv-montavimas"],
} as unknown as Request;

const ids = (leads: FixerLead[], limit = 8) =>
  pickLeadsForOffer(leads, request, NOW, limit).map((entry) => entry.id);

test("only leads of that trade who may still be texted are picked", () => {
  assert.deepEqual(
    ids([
      lead("ok"),
      lead("plumber", { trades: ["santechnikas"] }),
      lead("stopped", { status: "stopped" }),
      lead("joined", { status: "joined" }),
      lead("ignores", { unanswered: 3 }),
      lead("recent", { lastSmsAt: new Date(NOW - LEAD_REST_MS + 60_000) }),
      lead("rested", { lastSmsAt: new Date(NOW - LEAD_REST_MS) }),
    ]),
    ["ok", "rested"],
  );
});

test("resting numbers (just texted, or said no this week) are skipped", () => {
  const leads = [lead("a"), lead("bb"), lead("ccc")];
  assert.deepEqual(
    pickLeadsForOffer(
      leads,
      request,
      NOW,
      8,
      new Set([leads[1].phone]),
    ).map((entry) => entry.id),
    ["a", "ccc"],
  );
});

test("a specialist only hears about their own kind of job", () => {
  assert.deepEqual(
    ids([
      lead("locks", { onlyProblems: ["spynu-keitimas"] }),
      lead("tv", { onlyProblems: ["tv-montavimas", "lentynu-kabinimas"] }),
    ]),
    ["tv"],
  );
});

test("the least bothered leads go first and the limit holds", () => {
  const leads = [
    lead("twice", { unanswered: 2 }),
    lead("old", { lastSmsAt: new Date(NOW - 10 * LEAD_REST_MS) }),
    lead("never"),
    lead("once", { unanswered: 1 }),
  ];
  assert.deepEqual(ids(leads, 3), ["never", "old", "once"]);
  assert.deepEqual(ids(leads, 0), []);
});

test("texts only go out between 8 and 20 Vilnius time", () => {
  assert.equal(withinSmsHours(Date.UTC(2026, 11, 16, 6, 0)), true); // 08:00
  assert.equal(withinSmsHours(Date.UTC(2026, 11, 16, 5, 59)), false);
  assert.equal(withinSmsHours(Date.UTC(2026, 11, 16, 18, 0)), false); // 20:00
  assert.equal(withinSmsHours(Date.UTC(2026, 5, 16, 16, 59)), true); // 19:59 summer
});

test("the SMS is one plain segment with the link at the end", () => {
  const view = {
    code: "ATV-1",
    category: "Meistras",
    problems:
      "TV montavimas, Lentynų, karnizų, veidrodžių kabinimas, Durų remontas / reguliavimas, Spynų keitimas",
    description: null,
    summary: null,
    facts: [],
    photos: [],
    area: "Žirmūnai, Vilnius",
    when: "2026-12-18, Rytas (7–10)",
    urgent: false,
    price: "60–110 €",
  };
  const text = leadSmsText(view, "https://atvaziuoja.lt/p/abcdefghijkl");
  assert.ok(text.length <= SMS_SEGMENT, String(text.length));
  assert.match(text, /^[\x20-\x7e]+$/);
  assert.match(text, /Zirmunai, 2026-12-18, Rytas \(7-10\), ~60-110 EUR\./);
  assert.match(text, /Ar imtumete\? atvaziuoja\.lt\/p\/abcdefghijkl$/);

  const short = leadSmsText(
    { ...view, problems: "TV montavimas", price: null, area: "Vilnius" },
    "https://atvaziuoja.lt/p/abcdefghijkl",
  );
  assert.match(short, /meistro\. TV montavimas, Vilnius, 2026-12-18/);
});

test("a long job list keeps whole problems and counts the rest", () => {
  const job = "Langu valymas, Minkstu baldu valymas, Kilimu valymas";
  assert.equal(fitJob(job, 60), job);
  assert.equal(fitJob(job, 40), "Langu valymas, Minkstu baldu valymas +1");
  assert.equal(fitJob(job, 20), "Langu valymas +2");
  assert.equal(fitJob("Minkstu baldu valymas namuose", 20), "Minkstu baldu..");
  for (let room = 8; room < 60; room += 1) {
    assert.ok(fitJob(job, room).length <= room, `room ${room}`);
  }
});

test("a failed job text is sent again only while its last retry failed", () => {
  assert.equal(nextRetry("abc", {}), 1);
  assert.equal(nextRetry("abc", { other: "Failed" }), 1);
  // The retry is waiting, sent or delivered: leave the fixer alone.
  for (const state of ["Pending", "Processed", "Sent", "Delivered"]) {
    assert.equal(nextRetry("abc", { [retryId("abc", 1)]: state }), 0);
  }
  assert.equal(nextRetry("abc", { [retryId("abc", 1)]: "Failed" }), 2);
  assert.equal(
    nextRetry("abc", {
      [retryId("abc", 1)]: "Failed",
      [retryId("abc", 2)]: "Delivered",
    }),
    0,
  );
  const allFailed = Object.fromEntries(
    [1, 2, 3, 4].map((attempt) => [retryId("abc", attempt), "Failed"]),
  );
  assert.equal(nextRetry("abc", allFailed), 0);
});

test("the answer to a texted yes fits one plain SMS", () => {
  for (const text of [
    yesReplyText("https://atvaziuoja.lt/p/abcdefghijkl"),
    yesReplyText(null),
    yesReplyText(null, "https://atvaziuoja.lt/k/W_-WWWWWWWWW"),
  ]) {
    assert.ok(text.length <= 160, String(text.length));
    assert.match(text, /^[\x20-\x7e]+$/);
  }
  assert.match(
    yesReplyText("https://atvaziuoja.lt/p/abcdefghijkl"),
    /atvaziuoja\.lt\/p\/abcdefghijkl$/,
  );
});

test("a failed delivery report is not a reason to send the offer again", async () => {
  const { neverLeftPhone } = await import("./lead-offers");
  assert.equal(
    neverLeftPhone("Delivery result from SC +37069899821: 69"),
    false,
  );
  assert.equal(neverLeftPhone("RESULT_RIL_SMS_SEND_FAIL_RETRY"), true);
  assert.equal(neverLeftPhone("?"), true);
});
