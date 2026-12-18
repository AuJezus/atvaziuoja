import assert from "node:assert/strict";
import { test } from "node:test";
import {
  arrivalTimeOf,
  arrivalTimes,
  cleanArrivalTime,
  customerOfferMessage,
  outsideWish,
  proOtherTimeSms,
  visitWishLt,
  fixerSmsTime,
  proJobConfirmedSms,
  visitWhen,
} from "./customer-offer-texts";

const wish = (over: Record<string, string | null> = {}) => ({
  preferredDate: "2026-12-23",
  preferredTimeWindow: "betkada",
  timeFrom: null,
  timeTo: null,
  ...over,
});

test("any time of day leaves the hour to the fixer and the customer", () => {
  assert.equal(
    visitWhen(wish(), "en"),
    "Wednesday 23 December, time to be agreed with the pro",
  );
  assert.match(visitWhen(wish(), "lt"), /gruodžio 23.*laiką suderinsite/);
  // The form stores 07:00-18:00 for "any time"; it is still not a promise.
  assert.match(
    visitWhen(wish({ timeFrom: "07:00", timeTo: "18:00" }), "en"),
    /time to be agreed/,
  );
});

test("a wished part of the day or exact hours are shown as hours", () => {
  assert.equal(
    visitWhen(wish({ preferredTimeWindow: "popiet" }), "en"),
    "Wednesday 23 December, 13:00–16:00",
  );
  assert.equal(
    visitWhen(
      wish({
        preferredTimeWindow: "custom",
        timeFrom: "09:30",
        timeTo: "11:00",
      }),
      "en",
    ),
    "Wednesday 23 December, 09:30–11:00",
  );
});

test("no wished day still gives the customer something to read", () => {
  assert.equal(
    visitWhen(wish({ preferredDate: null }), "en"),
    "time to be agreed with the pro",
  );
});

const request = { name: "Ann <b>", publicCode: "ATV-TEST0001", locale: "en" };
const link = "https://atvaziuoja.lt/en/request/ATV-TEST0001";

test("the customer's message carries the fixer, time, price and link", () => {
  const message = customerOfferMessage(
    request,
    { who: "Švara & Co", when: "Wednesday 23 December", quote: "180 €" },
    link,
  );
  assert.match(message.subject, /ATV-TEST0001/);
  assert.match(message.html, /Švara &amp; Co/);
  assert.match(message.html, /Ann &lt;b&gt;/);
  assert.match(message.html, /180 €/);
  assert.ok(message.html.includes(`href="${link}"`));
  assert.equal(
    message.sms,
    `Atvaziuoja: a pro is ready for your request. Price: 180 €. Please confirm here: ${link}`,
  );
});

test("no price, or a long one, stays out of the SMS", () => {
  const none = customerOfferMessage(
    request,
    { who: "Jonas", when: "tomorrow", quote: null },
    link,
  );
  assert.match(none.html, /to be agreed with the pro before the work starts/);
  assert.ok(!none.sms.includes("Price"));
  const long = customerOfferMessage(
    request,
    { who: "Jonas", when: "tomorrow", quote: "nuo 35 €, medžiagos atskirai" },
    link,
  );
  assert.ok(!long.sms.includes("Price"));
  assert.match(long.html, /medžiagos atskirai/);
});

test("the customer is written to in their own language", () => {
  const lt = customerOfferMessage(
    { ...request, locale: "lt" },
    { who: "Jonas", when: "rytoj", quote: "50 €" },
    link,
  );
  assert.match(lt.subject, /Radome meistrą/);
  assert.match(lt.sms, /Kaina: 50 €\. Patvirtinkite:/);
});

test("the fixer's text is one plain SMS segment with the link", () => {
  const text = proJobConfirmedSms(
    "2026-12-23, Bet kuriuo metu (7–18)",
    "https://atvaziuoja.lt/p/abcdefghijklmnopqrstuvwxyz12",
  );
  assert.ok(text.length <= 160, String(text.length));
  assert.ok(/^[\x20-\x7e]+$/.test(text));
  assert.match(
    text,
    /klientas sutiko, darbas jusu\. 2026-12-23, Bet kuriuo metu \(7-18\)\./,
  );
  assert.ok(text.endsWith("atvaziuoja.lt/p/abcdefghijklmnopqrstuvwxyz12"));
});

test("a long time text gives way before the link does", () => {
  const text = proJobConfirmedSms(
    "x".repeat(120),
    "https://atvaziuoja.lt/p/abcdefghijklmnopqrstuvwxyz12",
  );
  assert.ok(text.length <= 160);
  assert.ok(!text.includes("xxx"));
});

test("fixers are not texted at night", () => {
  // 2026-12-17 is winter time: Vilnius is UTC+2.
  assert.equal(fixerSmsTime(Date.UTC(2026, 11, 17, 10, 0)), undefined);
  assert.equal(
    fixerSmsTime(Date.UTC(2026, 11, 17, 21, 30))?.toISOString(),
    "2026-12-18T06:00:00.000Z",
  );
  assert.equal(
    fixerSmsTime(Date.UTC(2026, 11, 17, 3, 0))?.toISOString(),
    "2026-12-17T06:00:00.000Z",
  );
});

test("the fixer's picked hour replaces 'to be agreed'", () => {
  assert.equal(
    visitWhen(wish(), "en", "10:00"),
    "Wednesday 23 December, around 10:00",
  );
  assert.match(visitWhen(wish(), "lt", "10:00"), /gruodžio 23.*apie 10:00/);
  assert.equal(arrivalTimeOf(visitWhen(wish(), "ru", "09:30")), "09:30");
  assert.equal(arrivalTimeOf("time to be agreed with the pro"), null);
  assert.equal(arrivalTimeOf("rytoj 9:00–11:00"), "09:00");
});

test("the fixer picks an hour inside what the customer asked for", () => {
  const any = arrivalTimes(wish({ timeFrom: "07:00", timeTo: "18:00" }));
  assert.equal(any[0], "07:00");
  assert.equal(any.at(-1), "17:30");
  assert.deepEqual(arrivalTimes(wish({ preferredTimeWindow: "pavakarys" })), [
    "16:00",
    "16:30",
    "17:00",
    "17:30",
  ]);
  // The wish is a suggestion: any hour of the working day may be offered.
  assert.equal(cleanArrivalTime("10:30"), "10:30");
  assert.equal(cleanArrivalTime("19:00"), "19:00");
  assert.equal(cleanArrivalTime("23:00"), null);
  assert.equal(cleanArrivalTime(""), null);
  const afternoon = wish({ preferredTimeWindow: "popiet" });
  assert.equal(
    outsideWish(afternoon, "Wednesday 23 December, around 14:00"),
    null,
  );
  assert.equal(
    outsideWish(afternoon, "Wednesday 23 December, around 09:00"),
    "13:00–16:00",
  );
  assert.equal(outsideWish(afternoon, "time to be agreed"), null);
  assert.equal(
    visitWishLt(wish({ timeFrom: "07:00", timeTo: "18:00" })).slice(-11),
    "07:00–18:00",
  );
  assert.match(
    proOtherTimeSms(
      "treciadienis, gruodzio 23 d., 13:00-16:00",
      "https://atvaziuoja.lt/p/abcdefghijklmnopqrstuvwxyz12",
    ),
    /^Atvaziuoja\.lt: klientas praso kito laiko: .*13:00-16:00\. Pasirinkite: atvaziuoja\.lt\/p\//,
  );
  // No wish at all: the whole working day is on offer.
  assert.equal(
    arrivalTimes(wish({ preferredTimeWindow: null })).at(-1),
    "19:30",
  );
});

test("a fixer's 'not your job' text is one plain part and names the job", async () => {
  const { proReleasedSms } = await import("./customer-offer-texts");
  const long = "Skalbimo mašina neišleidžia vandens ir stipriai triukšmauja";
  const when = "šeštadienis, gruodžio 19 d., apie 10:00";
  for (const reason of [
    "taken",
    "declined",
    "cancelled",
    "visitCancelled",
  ] as const) {
    for (const job of ["Teka čiaupas", long]) {
      const text = proReleasedSms(reason, job, "Buitinė technika", when);
      assert.ok(text.length <= 160, `${reason}: ${text.length}`);
      assert.ok(/^[\x20-\x7e]+$/.test(text), "plain alphabet");
    }
  }
  assert.match(
    proReleasedSms("taken", "Teka čiaupas", "Santechnika"),
    /darbui "Teka ciaupas" klientas si karta pasirinko kita meistra/,
  );
  // A name too long for one part gives way to the trade, never half a word.
  assert.match(
    proReleasedSms("declined", long, "Buitinė technika"),
    /darbui "Buitine technika"\./,
  );
  assert.match(
    proReleasedSms("visitCancelled", long, "Buitinė technika", when),
    /atsauke vizita \(sestadienis, gruodzio 19 d\., apie 10:00\), vaziuoti nereikia/,
  );
});
