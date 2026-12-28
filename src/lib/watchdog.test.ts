import {
  migrateTestDb,
  NIGHT,
  NOON,
  outbox,
  providers,
  resetOutbox,
  webhooks,
} from "./testing/flow-env";
import assert from "node:assert/strict";
import { before, beforeEach, mock, test } from "node:test";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { leadOffers, proOffers } from "@/db/schema";
import { notifyRequestCreated, sendManualSms } from "@/lib/notifications";
import { claimMark, getMark, setMark } from "@/lib/ops-marks";
import {
  acceptLeadOffer,
  loadLeadOfferByToken,
  offerRequestToLeads,
} from "@/lib/pro/lead-offers";
import { offerRequestToPros } from "@/lib/pro/offers";
import { isBalanceWarning, parseFailedSms } from "@/lib/sms-gateway";
import { setTextsPaused, textsPaused } from "@/lib/sms-pause";
import { clearDb, makeLeads, makePro, makeRequest } from "./testing/fixtures";
import {
  checkJobs,
  checkSms,
  jobAlerts,
  reportFailedTexts,
  runWatchdog,
  sendFallbackRounds,
  waveStep,
  type SearchFacts,
} from "./watchdog";

const MIN = 60_000;
const HOUR = 60 * MIN;

// The whole file runs on a clock of its own, so rows written "now" and the
// times the checks are asked about always agree, whenever the tests run.
before(async () => {
  mock.timers.enable({ apis: ["Date"], now: NOON });
  await migrateTestDb();
});
beforeEach(async () => {
  mock.timers.setTime(NOON);
  resetOutbox();
  await clearDb();
});

/** Moves the clock and returns the new time. */
function at(ms: number) {
  mock.timers.setTime(ms);
  return ms;
}

const facts = (over: Partial<SearchFacts> = {}): SearchFacts => ({
  told: 8,
  yes: 0,
  firstToldAt: NOON,
  lastWaveAt: null,
  waves: 0,
  customerWaitingSince: null,
  ...over,
});

const watched = (over: Record<string, unknown> = {}) =>
  ({
    status: "new",
    urgency: "planuojama",
    createdAt: new Date(NOON),
    preferredDate: "2026-12-18",
    timeFrom: "10:00",
    timeTo: "13:00",
    aiTriage: null,
    ...over,
  }) as Parameters<typeof waveStep>[0];

/* ---------------- pure decisions ---------------- */

test("the next round waits two hours, one for an urgent job", () => {
  assert.equal(waveStep(watched(), facts(), NOON + 119 * MIN, 2), null);
  assert.equal(waveStep(watched(), facts(), NOON + 2 * HOUR, 2), "next");
  const urgent = watched({ urgency: "skubu" });
  assert.equal(waveStep(urgent, facts(), NOON + 59 * MIN, 2), null);
  assert.equal(waveStep(urgent, facts(), NOON + HOUR, 2), "next");
});

test("no round once a fixer said yes, the job is booked, or it looks like spam", () => {
  const later = NOON + 3 * HOUR;
  assert.equal(waveStep(watched(), facts({ yes: 1 }), later, 2), null);
  assert.equal(
    waveStep(watched({ status: "confirmed" }), facts(), later, 2),
    null,
  );
  assert.equal(
    waveStep(watched({ status: "cancelled" }), facts(), later, 2),
    null,
  );
  assert.equal(
    waveStep(watched({ aiTriage: { spamLikely: true } }), facts(), later, 2),
    null,
  );
});

test("rounds stop at the limit, at night, for old requests and past visits", () => {
  const later = NOON + 3 * HOUR;
  assert.equal(
    waveStep(watched(), facts({ waves: 2, lastWaveAt: NOON }), later, 2),
    "exhausted",
  );
  assert.equal(waveStep(watched(), facts(), later, 0), "exhausted");
  // 23:30: nobody is texted, the round waits for the morning.
  assert.equal(waveStep(watched(), facts(), NIGHT, 2), null);
  assert.equal(
    waveStep(
      watched({ createdAt: new Date(NOON - 49 * HOUR) }),
      facts(),
      NOON,
      2,
    ),
    null,
  );
  assert.equal(
    waveStep(watched({ preferredDate: "2026-12-15" }), facts(), NOON, 2),
    null,
  );
});

test("a request nobody was told about gets its first round in texting hours", () => {
  const untold = facts({ told: 0, firstToldAt: null });
  // Not in the first minutes: the request is sending its own round then.
  assert.equal(waveStep(watched(), untold, NOON + 5 * MIN, 2), null);
  assert.equal(waveStep(watched(), untold, NOON + 15 * MIN, 2), "first");
  assert.equal(waveStep(watched(), untold, NIGHT, 2), null);
});

test("job warnings: close to the date, past it, urgent, customer silent", () => {
  // Visit on the 18th 10:00-13:00 Vilnius (08:00-11:00 UTC).
  const dayBefore = Date.UTC(2026, 11, 17, 9, 0);
  assert.deepEqual(jobAlerts(watched(), facts(), NOON + HOUR), []);
  assert.deepEqual(jobAlerts(watched(), facts(), dayBefore), ["soon"]);
  assert.deepEqual(jobAlerts(watched(), facts({ yes: 1 }), dayBefore), []);
  assert.deepEqual(
    jobAlerts(watched(), facts(), Date.UTC(2026, 11, 18, 11, 30)),
    ["missed"],
  );
  // A same-day request is not late the minute it arrives.
  const today = watched({
    preferredDate: "2026-12-16",
    timeFrom: "16:00",
    timeTo: "18:00",
  });
  assert.deepEqual(jobAlerts(today, facts(), NOON + 30 * MIN), []);
  assert.deepEqual(jobAlerts(today, facts(), NOON + 2 * HOUR), ["soon"]);
  const urgent = watched({ urgency: "skubu", preferredDate: null });
  assert.deepEqual(jobAlerts(urgent, facts(), NOON + HOUR), []);
  assert.deepEqual(jobAlerts(urgent, facts(), NOON + 2 * HOUR), ["urgent"]);
  assert.deepEqual(
    jobAlerts(
      watched(),
      facts({ yes: 1, customerWaitingSince: NOON }),
      NOON + 6 * HOUR,
    ),
    ["offer-wait"],
  );
});

test("the operator's empty-account text and a failure report are recognised", () => {
  assert.ok(
    isBalanceWarning("Jūsų sąskaitoje nepakanka pinigų šiai paslaugai."),
  );
  assert.ok(isBalanceWarning("Insufficient funds"));
  assert.ok(!isBalanceWarning("Gerai, galiu rytoj"));
  assert.deepEqual(
    parseFailedSms({
      event: "sms:failed",
      payload: { messageId: "s-1", recipient: "+37060000000", reason: "X" },
    }),
    { id: "s-1", phone: "+37060000000", error: "X" },
  );
  assert.equal(parseFailedSms({ event: "sms:received", payload: {} }), null);
});

/* ---------------- marks ---------------- */

test("a mark is claimed once per period", async () => {
  assert.equal(await claimMark("t", HOUR, NOON), true);
  assert.equal(await claimMark("t", HOUR, NOON + 10 * MIN), false);
  assert.equal(await claimMark("t", HOUR, NOON + HOUR), true);
  assert.equal((await getMark("t"))?.count, 2);
  const both = await Promise.all([
    claimMark("race", HOUR, NOON),
    claimMark("race", HOUR, NOON),
  ]);
  assert.equal(both.filter(Boolean).length, 1);
});

/* ---------------- fallback rounds ---------------- */

test("nobody says yes: the next fixers are texted, then ops are called", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(12);
  assert.equal(await offerRequestToLeads(request, NOON), 8);

  // Too early: nothing happens.
  assert.deepEqual(await sendFallbackRounds(at(NOON + HOUR)), {
    first: 0,
    next: 0,
    exhausted: 0,
  });
  assert.equal(outbox.texts.length, 8);

  // Two hours on: the remaining four leads hear about it (round size 5).
  resetOutbox();
  assert.equal((await sendFallbackRounds(at(NOON + 2 * HOUR))).next, 1);
  assert.equal(outbox.texts.length, 4);
  assert.ok(outbox.telegram.some((note) => note.includes("2 ratas")));
  assert.equal((await db.select().from(leadOffers)).length, 12);

  // Run again right away: no second copy.
  assert.equal((await sendFallbackRounds(at(NOON + 2 * HOUR + MIN))).next, 0);
  assert.equal(outbox.texts.length, 4);

  // Another two hours: nobody is left, so a person is asked, once.
  resetOutbox();
  assert.equal(
    (await sendFallbackRounds(at(NOON + 4 * HOUR + MIN))).exhausted,
    1,
  );
  assert.equal(outbox.texts.length, 0);
  assert.equal(outbox.telegram.filter((note) => note.includes("🆘")).length, 1);
  resetOutbox();
  await sendFallbackRounds(at(NOON + 7 * HOUR));
  assert.equal(outbox.telegram.length, 0);
});

test("a yes stops the rounds; the customer's no starts them again", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(12);
  await offerRequestToLeads(request, NOON);
  const [offer] = await db.select().from(leadOffers).limit(1);
  const { pro } = await acceptLeadOffer(
    (await loadLeadOfferByToken(offer.token))!,
    null,
    null,
  );
  resetOutbox();
  assert.equal((await sendFallbackRounds(at(NOON + 3 * HOUR))).next, 0);
  assert.equal(outbox.texts.length, 0);

  await db
    .update(proOffers)
    .set({ customerAnswer: "declined" })
    .where(eq(proOffers.proId, pro.id));
  assert.equal((await sendFallbackRounds(at(NOON + 3 * HOUR))).next, 1);
  assert.equal(outbox.texts.length, 4);
});

test("a later round reaches signed-up fixers who have not heard yet", async () => {
  const request = await makeRequest(NOON);
  for (let i = 0; i < 7; i += 1) await makePro();
  assert.equal((await offerRequestToPros(request)).length, 5);
  resetOutbox();
  assert.equal((await offerRequestToPros(request)).length, 2);
  assert.equal(outbox.emails.length, 2);
  assert.equal((await offerRequestToPros(request)).length, 0);
});

test("a request that arrived at night gets its first round in the morning", async () => {
  at(NIGHT);
  const request = await makeRequest(NIGHT);
  await makeLeads(3);
  assert.equal(await offerRequestToLeads(request, at(NIGHT)), 0);
  assert.equal((await sendFallbackRounds(at(NIGHT + 10 * MIN))).first, 0);
  // 08:30 Vilnius the next morning.
  const morning = Date.UTC(2026, 11, 17, 6, 30);
  assert.equal((await sendFallbackRounds(at(morning))).first, 1);
  assert.equal(outbox.texts.length, 3);
});

test("the fallback can be switched off", async () => {
  process.env.LEAD_SMS_FALLBACK_WAVES = "0";
  try {
    const request = await makeRequest(NOON);
    await makeLeads(12);
    await offerRequestToLeads(request, NOON);
    resetOutbox();
    const done = await sendFallbackRounds(at(NOON + 2 * HOUR));
    assert.equal(done.next, 0);
    assert.equal(outbox.texts.length, 0);
  } finally {
    delete process.env.LEAD_SMS_FALLBACK_WAVES;
  }
});

/* ---------------- jobs close to their date ---------------- */

test("ops hear once about a job a day away with no fixer", async () => {
  await makeRequest(NOON);
  const dayBefore = Date.UTC(2026, 11, 17, 9, 0);
  assert.equal(await checkJobs(at(dayBefore)), 1);
  assert.match(outbox.telegram[0], /⏰ ATV-TEST/);
  assert.equal(await checkJobs(at(dayBefore + 10 * MIN)), 0);
  // At night ops are left alone; the morning run would say it.
  await makeRequest(NOON);
  assert.equal(await checkJobs(at(Date.UTC(2026, 11, 17, 21, 30))), 0);
});

/* ---------------- the phone and its texts ---------------- */

test("ops hear when the phone goes quiet, are not nagged, and hear when it is back", async () => {
  providers.phoneLastSeen = new Date(NOON - 50 * MIN);
  assert.equal((await checkSms(NOON)).phone, "offline");
  assert.equal(outbox.telegram.filter((n) => n.includes("📵")).length, 1);
  await checkSms(at(NOON + 10 * MIN));
  assert.equal(outbox.telegram.filter((n) => n.includes("📵")).length, 1);
  await checkSms(at(NOON + 3 * HOUR + MIN));
  assert.equal(outbox.telegram.filter((n) => n.includes("📵")).length, 2);

  providers.phoneLastSeen = new Date(NOON + 4 * HOUR);
  assert.equal((await checkSms(at(NOON + 4 * HOUR + MIN))).phone, "online");
  assert.equal(outbox.telegram.filter((n) => n.includes("✅")).length, 1);
  await checkSms(at(NOON + 4 * HOUR + 2 * MIN));
  assert.equal(outbox.telegram.filter((n) => n.includes("✅")).length, 1);
});

test("a quiet phone at night waits for the morning", async () => {
  providers.phoneLastSeen = new Date(NIGHT - 2 * HOUR);
  assert.equal((await checkSms(at(NIGHT))).phone, "offline");
  assert.equal(outbox.telegram.length, 0);
});

test("a ping from the phone counts as a sign of life", async () => {
  providers.phoneLastSeen = new Date(NOON - 3 * HOUR);
  await setMark("phone-ping", NOON - 5 * MIN);
  assert.equal((await checkSms(at(NOON))).phone, "online");
  assert.equal(outbox.telegram.length, 0);
});

test("a customer's failed text is named, sent once more, and reported once", async () => {
  const request = await makeRequest(NOON);
  await notifyRequestCreated(request);
  const [text] = outbox.texts;
  text.state = "Failed";
  text.error = "RESULT_RIL_SMS_SEND_FAIL_RETRY";
  resetOutboxKeepingTexts();

  const now = NOON;
  assert.equal((await checkSms(at(now))).failed, 1);
  const [alert] = outbox.telegram;
  assert.match(alert, /klientas Klientas \(ATV-TEST/);
  assert.match(alert, /siunčiame dar kartą/);
  const again = outbox.texts.filter((t) => t.id === `rf-${text.id}`);
  assert.equal(again.length, 1);
  assert.equal(again[0].text, text.text);
  assert.equal(again[0].to, text.to);

  // The next run says nothing new and sends nothing.
  assert.equal((await checkSms(at(now + 10 * MIN))).failed, 0);
  assert.equal(outbox.telegram.length, 1);
  assert.equal(outbox.texts.length, 2);

  // The second try fails too: reported, but never sent a third time.
  again[0].state = "Failed";
  again[0].error = "RESULT_RIL_SMS_SEND_FAIL_RETRY";
  assert.equal((await checkSms(at(now + 20 * MIN))).failed, 1);
  assert.match(outbox.telegram[1], /pakartotinis/);
  assert.match(outbox.telegram[1], /SIM sąskaitoje/);
  assert.equal(outbox.texts.length, 2);
});

test("a failure reported by the phone's webhook and by the check is one alert", async () => {
  const request = await makeRequest(NOON);
  await notifyRequestCreated(request);
  const [text] = outbox.texts;
  text.state = "Failed";
  text.error = "RESULT_ERROR_GENERIC_FAILURE";
  resetOutboxKeepingTexts();
  const now = NOON;
  assert.equal(
    await reportFailedTexts(
      [{ id: text.id, phone: text.to, error: text.error }],
      now,
      1,
    ),
    1,
  );
  assert.equal((await checkSms(at(now))).failed, 0);
  assert.equal(outbox.telegram.length, 1);
});

test("the same words to the same number are not sent twice in a row", async () => {
  const request = await makeRequest(NOON);
  await notifyRequestCreated(request);
  await notifyRequestCreated(request);
  assert.equal(outbox.texts.length, 1);
  // A person who asks for the same text again gets it.
  await sendManualSms("+37060000001", "Labas");
  await sendManualSms("+37060000001", "Labas");
  assert.equal(outbox.texts.length, 3);
});

test("the pause switch stops every text, keeps email, and resumes cleanly", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(3);
  await setTextsPaused(true, "test");

  await notifyRequestCreated(request);
  assert.equal(await sendManualSms("+37060000001", "Labas"), false);
  assert.equal(await offerRequestToLeads(request, NOON), 0);
  await sendFallbackRounds(at(NOON + 10 * MIN));
  assert.equal(outbox.texts.length, 0);
  // The customer still hears by email, and no lead was marked as told.
  assert.equal(outbox.emails.length, 1);
  assert.equal((await db.select().from(leadOffers)).length, 0);

  // Back on: the request that reached nobody gets its round.
  await setTextsPaused(false);
  assert.equal(await textsPaused(), false);
  assert.equal((await sendFallbackRounds(at(NOON + 45 * MIN))).first, 1);
  assert.equal(outbox.texts.length, 3);

  assert.equal(await textsPaused({ SMS_PAUSED: "1" }), true);
});

test("one run does everything, registers the webhooks, and survives a dead gateway", async () => {
  const result = await runWatchdog(at(NOON));
  assert.deepEqual(result.hooks, ["atvaziuoja-failed", "atvaziuoja-ping"]);
  assert.deepEqual(
    webhooks.map((hook) => hook.event),
    ["sms:failed", "system:ping"],
  );
  assert.ok(
    webhooks.every((hook) => hook.url.includes("/api/sms/inbound?key=")),
  );

  resetOutbox();
  providers.gatewayDown = true;
  await makeRequest(Date.UTC(2026, 11, 16, 9, 0));
  const broken = await runWatchdog(at(NOON + 10 * MIN));
  assert.equal(broken.sms, "error");
  assert.notEqual(broken.jobs, "error");
  assert.equal(
    outbox.telegram.filter((n) => n.includes("patikra nepavyko")).length,
    1,
  );
  await runWatchdog(at(NOON + 20 * MIN));
  assert.equal(
    outbox.telegram.filter((n) => n.includes("patikra nepavyko")).length,
    1,
  );
  assert.deepEqual(outbox.unexpected, []);
});

function resetOutboxKeepingTexts() {
  outbox.emails.length = 0;
  outbox.telegram.length = 0;
}

test("a failed text the site has no record of is not announced", async () => {
  assert.equal(
    await reportFailedTexts(
      [{ id: "typed-on-the-phone", phone: "abc", error: "X" }],
      NOON,
    ),
    0,
  );
  assert.equal(outbox.telegram.length, 0);
});
