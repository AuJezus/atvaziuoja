import assert from "node:assert/strict";
import { test } from "node:test";
import type { Pro, Request } from "../../db/schema";
import {
  cleanQuote,
  offerReminderDue,
  offerReminderText,
  offerView,
  pickProsForOffer,
} from "./offers";

const pro = (id: string, over: Partial<Pro> = {}) =>
  ({
    id,
    name: `Meistras ${id}`,
    phone: `+3706000${id}`,
    email: `${id}@example.com`,
    trades: ["santechnikas"],
    areas: ["all"],
    availability: [],
    status: "active",
    ...over,
  }) as Pro;

const request = {
  id: "r1",
  publicCode: "ATV-1",
  category: "santechnikas",
  problems: ["teka-ciaupas"],
  description: "Laša virtuvėje",
  urgency: "skubu",
  address: "Slapta g. 5-12",
  city: "Vilnius",
  name: "Ona Onaitė",
  phone: "+37061111111",
  email: "ona@example.com",
  status: "new",
  preferredDate: "2026-12-16",
  preferredTimeWindow: "rytas",
  estimatedPriceFrom: 30,
  estimatedPriceTo: 60,
  aiTriage: { areaId: "zirmunai", priority: "urgent", spamLikely: false },
  aiSummaryLt: "Laša virtuvės maišytuvas iš snapelio, reikia sutaisyti.",
  aiFacts: [
    {
      key: "teka-ciaupas.vieta",
      label: "Which room is the tap in",
      value: "Virtuvė",
    },
    { key: "teka-ciaupas.kur-teka", label: "Iš kur teka", value: " " },
  ],
  imageUrls: ["data:image/jpeg;base64,AAAA"],
} as unknown as Request;

test("offers go to switched-on fixers of that trade, with or without email", () => {
  const picked = pickProsForOffer(
    [
      pro("a"),
      pro("noemail", { email: null }),
      pro("paused", { status: "paused" }),
      pro("rejected", { status: "rejected" }),
      pro("electric", { trades: ["elektrikas"] }),
      pro("test", { name: "TESTAS Claude" }),
      pro("b", { status: "new" }),
    ],
    request,
  ).map((entry) => entry.id);
  assert.deepEqual(picked.sort(), ["a", "b", "noemail"]);
});

test("at most five fixers hear about one request", () => {
  const many = Array.from({ length: 9 }, (_, index) => pro(`p${index}`));
  assert.equal(pickProsForOffer(many, request).length, 5);
});

test("the offer shows the job but not who or exactly where", () => {
  const view = offerView(request);
  const text = JSON.stringify(view);
  assert.match(view.area, /Žirmūnai, Vilnius/);
  assert.equal(view.price, "30–60 €");
  assert.equal(view.urgent, true);
  for (const secret of ["Slapta", "Ona", "61111111", "ona@"]) {
    assert.equal(text.includes(secret), false, secret);
  }
});

test("the offer carries the brief, the interview answers and the photos", () => {
  const view = offerView(request);
  assert.match(view.summary ?? "", /maišytuvas/);
  // Labels come from the Lithuanian checklist, blank answers are dropped.
  assert.deepEqual(view.facts, [
    { label: "Kurioje patalpoje čiaupas", value: "Virtuvė" },
  ]);
  assert.equal(view.photos.length, 1);
});

test("a fixer's price is tidied, and a bare number gets the euro sign", () => {
  assert.equal(cleanQuote(" 50 "), "50 €");
  assert.equal(cleanQuote("40-60"), "40-60 €");
  assert.equal(cleanQuote("45,50"), "45,50 €");
  assert.equal(
    cleanQuote("nuo 35 €,  medžiagos atskirai"),
    "nuo 35 €, medžiagos atskirai",
  );
  assert.equal(cleanQuote("   "), null);
  assert.equal(cleanQuote(null), null);
  assert.equal(cleanQuote("x".repeat(200))?.length, 60);
});

test("an unanswered offer is reminded once half an hour later, never at night", () => {
  const at = (iso: string) => Date.parse(iso);
  // Winter time: Vilnius is UTC+2.
  const noon = at("2027-01-04T10:00:00Z");
  assert.equal(offerReminderDue(noon, noon + 29 * 60_000), false);
  assert.equal(offerReminderDue(noon, noon + 31 * 60_000), true);
  assert.equal(offerReminderDue(noon, noon + 25 * 3_600_000), false);
  // Offered at 20:50: half an hour later it is night, so not yet.
  const evening = at("2027-01-04T18:50:00Z");
  assert.equal(offerReminderDue(evening, at("2027-01-04T19:30:00Z")), false);
  assert.equal(offerReminderDue(evening, at("2027-01-05T06:10:00Z")), true);
  // Offered at 03:00: the first text waits for 08:00, the reminder for 08:30.
  const night = at("2027-01-04T01:00:00Z");
  assert.equal(offerReminderDue(night, at("2027-01-04T06:10:00Z")), false);
  assert.equal(offerReminderDue(night, at("2027-01-04T06:31:00Z")), true);
});

test("the reminder fits one plain SMS segment", () => {
  const link = "https://atvaziuoja.lt/p/abcdefghijklmnopqrstuvwxyz12";
  const short = offerReminderText("Teka / laša čiaupas", link);
  assert.match(short, /Teka \/ lasa ciaupas/);
  assert.match(short, /atvaziuoja\.lt\/p\/abcdefghijklmnopqrstuvwxyz12/);
  const long = offerReminderText(
    "Labai ilgas darbo pavadinimas ".repeat(10),
    link,
  );
  assert.ok(long.length <= 160, String(long.length));
  assert.ok(/^[\x20-\x7e]+$/.test(long));
});
