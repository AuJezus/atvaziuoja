import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ASK_AFTER_MS,
  REMIND_AFTER_MS,
  cleanFinalPrice,
  cleanRating,
  cleanReviewText,
  closeoutAskDue,
  proCloseoutSms,
  readCloseoutReply,
  reviewAuthorName,
  reviewRequestMessage,
} from "./texts";

const HOUR = 3_600_000;
const visit = Date.UTC(2026, 11, 23, 8, 0);
const fresh = { askedAt: null, askCount: 0, answered: false };

test("the fixer is asked three hours after the visit, not before", () => {
  assert.equal(closeoutAskDue(visit, fresh, visit + HOUR), false);
  assert.equal(closeoutAskDue(visit, fresh, visit + ASK_AFTER_MS), true);
});

test("no visit time, an answer or an old visit means no question", () => {
  assert.equal(closeoutAskDue(null, fresh, visit + 5 * HOUR), false);
  assert.equal(
    closeoutAskDue(visit, { ...fresh, answered: true }, visit + 5 * HOUR),
    false,
  );
  assert.equal(closeoutAskDue(visit, fresh, visit + 11 * 24 * HOUR), false);
});

test("one reminder after forty hours, then silence", () => {
  const askedAt = visit + 4 * HOUR;
  const once = { askedAt, askCount: 1, answered: false };
  assert.equal(closeoutAskDue(visit, once, askedAt + 10 * HOUR), false);
  assert.equal(closeoutAskDue(visit, once, askedAt + REMIND_AFTER_MS), true);
  const twice = {
    askedAt: askedAt + REMIND_AFTER_MS,
    askCount: 2,
    answered: false,
  };
  assert.equal(closeoutAskDue(visit, twice, askedAt + 200 * HOUR), false);
});

test("the question is one plain SMS segment with the link", () => {
  const text = proCloseoutSms(
    "ATV-MMB5JSPX",
    "https://atvaziuoja.lt/p/abcdefghijklmnopqrstuvwxyz12",
  );
  assert.ok(text.length <= 160, String(text.length));
  assert.match(text, /atvaziuoja\.lt\/p\/abcdefghijklmnopqrstuvwxyz12$/);
  assert.doesNotMatch(text, /[^\x20-\x7e]/);
});

test("a number is the price the fixer was paid", () => {
  assert.deepEqual(readCloseoutReply("80"), { kind: "done", price: 80 });
  assert.deepEqual(readCloseoutReply("Atlikta, 65,50 eur"), {
    kind: "done",
    price: 65.5,
  });
  assert.deepEqual(readCloseoutReply("taip 120€"), {
    kind: "done",
    price: 120,
  });
});

test("done without a price is still done", () => {
  assert.deepEqual(readCloseoutReply("Taip, atlikta"), {
    kind: "done",
    price: null,
  });
  assert.deepEqual(readCloseoutReply("Padaryta."), {
    kind: "done",
    price: null,
  });
});

test("no means the job did not happen", () => {
  assert.deepEqual(readCloseoutReply("NE"), { kind: "not_done" });
  assert.deepEqual(readCloseoutReply("Ne, klientas atšaukė"), {
    kind: "not_done",
  });
  assert.deepEqual(readCloseoutReply("neįvyko"), { kind: "not_done" });
  assert.deepEqual(readCloseoutReply("dar ne, rytoj 10"), { kind: "not_done" });
});

test("times, dates, phone numbers and long texts are left to a person", () => {
  for (const text of [
    "busiu 10:30",
    "perkelta i 12-23",
    "paskambinkit 861234567",
    "nezinau",
    "50 arba 60",
    "0",
    "atlikta ".repeat(20),
  ]) {
    assert.deepEqual(readCloseoutReply(text), { kind: "unknown" }, text);
  }
});

test("final price from a form", () => {
  assert.equal(cleanFinalPrice("80"), 80);
  assert.equal(cleanFinalPrice(" 80,50 € "), 80.5);
  assert.equal(cleanFinalPrice("0"), 0);
  assert.equal(cleanFinalPrice(""), null);
  assert.equal(cleanFinalPrice("apie 80"), null);
  assert.equal(cleanFinalPrice("40-60"), null);
});

test("only the first name is shown with a review", () => {
  assert.equal(reviewAuthorName("ona Onaitė"), "Ona");
  assert.equal(reviewAuthorName("  Jean-Luc Picard"), "Jean-Luc");
  assert.equal(reviewAuthorName("+37061234567"), "");
});

test("review text and rating are cleaned", () => {
  assert.equal(
    cleanReviewText("  Labai   gerai \n\n\n\n ačiū  "),
    "Labai gerai \n\n ačiū",
  );
  assert.equal(cleanReviewText("   "), null);
  assert.equal(cleanReviewText("x".repeat(2000))?.length, 1000);
  assert.equal(cleanRating("5"), 5);
  assert.equal(cleanRating("0"), null);
  assert.equal(cleanRating("4.5"), null);
  assert.equal(cleanRating("6"), null);
});

test("the review request is in the customer's language and escapes names", () => {
  const base = {
    name: "<b>Ona</b>",
    publicCode: "ATV-1",
    meistrasName: "Jonas",
  };
  const lt = reviewRequestMessage(
    { ...base, locale: "lt" },
    "https://atvaziuoja.lt/uzklausa/ATV-1",
  );
  assert.match(lt.subject, /ATV-1/);
  assert.match(lt.html, /&lt;b&gt;Ona/);
  assert.match(lt.html, /class="notranslate">Jonas<\/span> pažymėjo/);
  assert.match(lt.sms, /uzklausa\/ATV-1$/);
  const en = reviewRequestMessage(
    { ...base, locale: "en", meistrasName: null },
    "https://atvaziuoja.lt/en/request/ATV-1",
  );
  assert.match(en.html, /Your pro marked/);
  const ru = reviewRequestMessage({ ...base, locale: "ru" }, "https://x");
  assert.match(ru.sms, /Оцените/);
});
