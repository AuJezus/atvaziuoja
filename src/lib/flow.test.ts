import {
  migrateTestDb,
  NIGHT,
  NOON,
  outbox,
  providers,
  resetOutbox,
} from "./testing/flow-env";
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  fixerLeads,
  leadOffers,
  proJobs,
  proOffers,
  requests,
} from "@/db/schema";
import { confirmVisit, setRequestStatus } from "@/lib/admin-service";
import { notifyRequestCreated } from "@/lib/notifications";
import {
  answerCustomerOffer,
  autoOfferToCustomer,
  loadCustomerOffers,
} from "@/lib/pro/customer-offers";
import {
  acceptLeadOffer,
  declineByReply,
  loadLeadOfferByToken,
  offerRequestToLeads,
  retryFailedLeadOffers,
} from "@/lib/pro/lead-offers";
import {
  joinLead,
  loadLeadByKey,
  sendLeadInvites,
} from "@/lib/pro/lead-invites";
import { offerRequestToPros, remindUnansweredOffers } from "@/lib/pro/offers";
import { setTextsPaused } from "@/lib/sms-pause";
import { gatewayReport, smsGatewayConfig } from "@/lib/sms-gateway";
import { isKnownNumber, recordSms } from "@/lib/sms-history";
import { clearDb, makeLeads, makePro, makeRequest } from "./testing/fixtures";

/**
 * The whole job flow against a real (temporary) database with fake
 * providers: what a customer, a fixer and ops are actually sent at each
 * step, and that nothing is sent twice.
 */

before(migrateTestDb);
beforeEach(async () => {
  resetOutbox();
  // Each test starts with no fixers, so one test's leads never answer another's.
  await clearDb();
});

const reload = async (id: string) =>
  (await db.select().from(requests).where(eq(requests.id, id)))[0];

/** A lead taps the texted link and says yes, as the offer page does. */
async function leadSaysYes(requestId: string, quote = "45 €") {
  const [offer] = await db
    .select()
    .from(leadOffers)
    .where(eq(leadOffers.requestId, requestId))
    .limit(1);
  const row = await loadLeadOfferByToken(offer.token);
  assert.ok(row);
  const { pro } = await acceptLeadOffer(
    row,
    quote,
    "gruodžio 18 d., apie 11:00",
  );
  await autoOfferToCustomer(requestId, pro.id);
  return pro;
}

async function customerOfferId(requestId: string, proId: string) {
  const [offer] = await db
    .select()
    .from(proOffers)
    .where(and(eq(proOffers.requestId, requestId), eq(proOffers.proId, proId)));
  return offer.id;
}

test("request to booked visit: everyone is told once", async () => {
  const request = await makeRequest(NOON);
  const emailed = await makePro();
  await makeLeads(3);

  // 1. The customer's receipt.
  await notifyRequestCreated(request);
  assert.equal(outbox.emails.filter((m) => m.to === request.email).length, 1);
  assert.equal(outbox.texts.filter((t) => t.to === request.phone).length, 1);

  // 2. Fixers hear about it: the signed-up one by email and text, leads
  // by text.
  await offerRequestToPros(request);
  assert.equal(outbox.emails.filter((m) => m.to === emailed.email).length, 1);
  assert.equal(await offerRequestToLeads(request, NOON), 3);
  const offerTexts = outbox.texts.filter((t) => t.text.includes("/p/"));
  assert.equal(offerTexts.length, 4);
  // The signed-up fixer's text goes at once; the leads' round is spaced.
  assert.equal(offerTexts.filter((t) => t.to === emailed.phone).length, 1);
  const offers = offerTexts.filter((t) => t.to !== emailed.phone);
  for (const text of offers) {
    assert.ok(text.text.length <= 160, "one SMS part");
    assert.ok(/^[\x20-\x7e]+$/.test(text.text), "plain alphabet");
    assert.ok(text.scheduleAt, "spaced in the phone's queue");
  }
  const gaps = offers
    .map((t) => t.scheduleAt!.getTime())
    .sort((a, b) => a - b)
    .map((at, i, all) => (i ? at - all[i - 1] : Infinity));
  assert.ok(Math.min(...gaps) >= 60_000, "at least a minute apart");

  // 3. A lead says yes: the customer gets the offer by email and text.
  resetOutbox();
  const pro = await leadSaysYes(request.id);
  assert.equal(outbox.emails.filter((m) => m.to === request.email).length, 1);
  assert.equal(outbox.texts.filter((t) => t.to === request.phone).length, 1);
  assert.equal((await reload(request.id)).status, "reviewing");
  assert.equal((await loadCustomerOffers(await reload(request.id))).length, 1);

  // 4. The customer accepts: visit confirmed, fixer told, job in the calendar.
  resetOutbox();
  const offerId = await customerOfferId(request.id, pro.id);
  assert.deepEqual(
    await answerCustomerOffer(request.publicCode, offerId, true),
    { ok: true },
  );
  const booked = await reload(request.id);
  assert.equal(booked.status, "confirmed");
  assert.equal(booked.proId, pro.id);
  assert.equal(booked.meistrasPhone, pro.phone);
  assert.equal(outbox.texts.filter((t) => t.to === request.phone).length, 1);
  assert.equal(outbox.emails.filter((m) => m.to === request.email).length, 1);
  const fixerTexts = outbox.texts.filter((t) => t.to === pro.phone);
  assert.equal(fixerTexts.length, 1);
  assert.match(fixerTexts[0].text, /klientas sutiko/i);
  const jobs = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, request.id));
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].proId, pro.id);
  assert.ok(outbox.telegram.some((note) => note.includes("Klientas sutiko")));

  // 5. A second tap changes nothing and sends nothing.
  resetOutbox();
  assert.deepEqual(
    await answerCustomerOffer(request.publicCode, offerId, true),
    { error: "offerGone" },
  );
  assert.equal(outbox.texts.length + outbox.emails.length, 0);
  assert.deepEqual(outbox.unexpected, []);
});

test("a request is offered to each fixer once, however often it is run", async () => {
  const request = await makeRequest(NOON);
  await makePro();
  await makeLeads(2);
  await offerRequestToPros(request);
  await offerRequestToLeads(request, NOON);
  const before = outbox.texts.length + outbox.emails.length;
  // The signed-up fixer's email and text, and a text to each lead.
  assert.equal(before, 4);
  assert.deepEqual(await offerRequestToPros(request), []);
  assert.equal(await offerRequestToLeads(request, NOON), 0);
  assert.equal(outbox.texts.length + outbox.emails.length, before);
});

test("a fixer who does not answer an offer is reminded once", async () => {
  const request = await makeRequest(NOON);
  const fixer = await makePro();
  await offerRequestToPros(request);
  await db
    .update(proOffers)
    .set({ createdAt: new Date(NOON) })
    .where(eq(proOffers.requestId, request.id));
  const toFixer = () => outbox.texts.filter((t) => t.to === fixer.phone).length;
  assert.equal(toFixer(), 1);

  assert.equal(await remindUnansweredOffers(NOON + 10 * 60_000), 0);
  assert.equal(await remindUnansweredOffers(NOON + 31 * 60_000), 1);
  assert.equal(toFixer(), 2);
  assert.match(outbox.texts.at(-1)!.text, /primename/);
  assert.ok(outbox.texts.at(-1)!.text.length <= 160);
  // Never twice, however often the check runs.
  assert.equal(await remindUnansweredOffers(NOON + 45 * 60_000), 0);
  assert.equal(toFixer(), 2);
});

test("no reminder once the fixer answered or while texts are paused", async () => {
  const request = await makeRequest(NOON);
  const fixer = await makePro();
  await offerRequestToPros(request);
  await db
    .update(proOffers)
    .set({ createdAt: new Date(NOON) })
    .where(eq(proOffers.requestId, request.id));
  await setTextsPaused(true);
  assert.equal(await remindUnansweredOffers(NOON + 31 * 60_000), 0);
  await setTextsPaused(false);
  await db
    .update(proOffers)
    .set({ status: "declined" })
    .where(eq(proOffers.requestId, request.id));
  assert.equal(await remindUnansweredOffers(NOON + 32 * 60_000), 0);
  assert.equal(outbox.texts.filter((t) => t.to === fixer.phone).length, 1);
});

test("nobody is texted at night; a booked fixer's text waits for 08:00", async () => {
  const request = await makeRequest(NIGHT);
  await makeLeads(2);
  assert.equal(await offerRequestToLeads(request, NIGHT), 0);
  assert.equal(outbox.texts.length, 0);

  const realNow = Date.now;
  Date.now = () => NIGHT;
  try {
    const pro = await makePro({ email: null });
    await confirmVisit({
      ref: request.id,
      proId: pro.id,
      arrivalWindow: "gruodžio 18 d., apie 11:00",
    });
    const [text] = outbox.texts.filter((t) => t.to === pro.phone);
    assert.ok(text?.scheduleAt, "held in the queue");
    // 08:00 in Vilnius on 17 Dec is 06:00 UTC.
    assert.equal(text.scheduleAt.toISOString(), "2026-12-17T06:00:00.000Z");
  } finally {
    Date.now = realNow;
  }
});

test("a gateway that is down costs the lead nothing and is tried again", async () => {
  const request = await makeRequest(NOON);
  const [lead] = await makeLeads(1);
  providers.gatewayDown = true;
  assert.equal(await offerRequestToLeads(request, NOON), 0);
  assert.equal((await db.select().from(leadOffers)).length, 0);
  const [after] = await db
    .select()
    .from(fixerLeads)
    .where(eq(fixerLeads.id, lead.id));
  assert.equal(after.unanswered, 0);
  assert.equal(after.lastSmsAt, null);

  providers.gatewayDown = false;
  assert.equal(await offerRequestToLeads(request, NOON), 1);
});

test("a text the phone could not send goes out again, once per attempt", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(1);
  await offerRequestToLeads(request, NOON);
  outbox.texts[0].state = "Failed";
  outbox.texts[0].error = "RESULT_RIL_SMS_SEND_FAIL_RETRY";

  const report = () =>
    gatewayReport(smsGatewayConfig()!, new Date(Date.now() - 3_600_000));
  assert.equal(await retryFailedLeadOffers(await report(), NOON), 1);
  assert.equal(outbox.texts.length, 2);
  assert.equal(outbox.texts[1].text, outbox.texts[0].text);
  // The retry is on its way: asking again must not send a third text.
  assert.equal(await retryFailedLeadOffers(await report(), NOON), 0);
  assert.equal(outbox.texts.length, 2);
});

test("a failed delivery report is not answered with a second copy", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(1);
  await offerRequestToLeads(request, NOON);
  outbox.texts[0].state = "Failed";
  outbox.texts[0].error = "Delivery result from SC +37069899821: 69";
  const report = await gatewayReport(
    smsGatewayConfig()!,
    new Date(Date.now() - 3_600_000),
  );
  assert.equal(await retryFailedLeadOffers(report, NOON), 0);
  assert.equal(outbox.texts.length, 1);
});

test("the customer says no: the request stays open for the next fixer", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(2);
  await offerRequestToLeads(request, NOON);
  const first = await leadSaysYes(request.id);
  await answerCustomerOffer(
    request.publicCode,
    await customerOfferId(request.id, first.id),
    false,
  );
  const open = await reload(request.id);
  assert.equal(open.status, "reviewing");
  assert.equal(open.proId, null);
  assert.equal((await loadCustomerOffers(open)).length, 0);
  assert.ok(outbox.telegram.some((note) => note.includes("atsisakė")));

  // The other lead can still take it, and the customer hears about them.
  resetOutbox();
  const [other] = await db
    .select()
    .from(leadOffers)
    .where(
      and(eq(leadOffers.requestId, request.id), eq(leadOffers.status, "sent")),
    );
  const row = await loadLeadOfferByToken(other.token);
  const { pro } = await acceptLeadOffer(row!, null, null);
  await autoOfferToCustomer(request.id, pro.id);
  assert.equal(outbox.emails.filter((m) => m.to === request.email).length, 1);
  assert.equal((await loadCustomerOffers(await reload(request.id))).length, 1);
});

/** Every lead offered this request says yes, in the order they were asked. */
async function allLeadsSayYes(requestId: string) {
  const offers = await db
    .select()
    .from(leadOffers)
    .where(eq(leadOffers.requestId, requestId))
    .orderBy(leadOffers.id);
  const fixers = [];
  for (const [index, offer] of offers.entries()) {
    const row = await loadLeadOfferByToken(offer.token);
    const { pro } = await acceptLeadOffer(
      row!,
      `${40 + index * 5} €`,
      `gruodžio 18 d., apie 1${index}:00`,
    );
    await autoOfferToCustomer(requestId, pro.id);
    fixers.push(pro);
  }
  return fixers;
}

const releaseTexts = (phone: string) =>
  outbox.texts.filter(
    (t) => t.to === phone && /kita meistra|nepasirinko|atsauke/.test(t.text),
  );

test("every fixer's offer is texted to the customer, later ones as one more", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(3);
  await offerRequestToLeads(request, NOON);
  resetOutbox();
  await allLeadsSayYes(request.id);
  const texts = outbox.texts.filter((t) => t.to === request.phone);
  assert.equal(texts.length, 3);
  assert.match(texts[0].text, /radome meistra/);
  assert.match(texts[1].text, /dar vienas meistras/);
  assert.match(texts[2].text, /dar vienas meistras/);
  for (const text of texts) {
    assert.ok(text.text.length <= 160, "one SMS part");
    assert.ok(/^[\x20-\x7e]+$/.test(text.text), "plain alphabet");
  }
  assert.equal(outbox.emails.filter((m) => m.to === request.email).length, 3);
  assert.equal((await loadCustomerOffers(await reload(request.id))).length, 3);
});

test("the customer picks one fixer: the others are told once, the winner is not", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(3);
  await offerRequestToLeads(request, NOON);
  const [first, second, third] = await allLeadsSayYes(request.id);
  resetOutbox();
  await answerCustomerOffer(
    request.publicCode,
    await customerOfferId(request.id, second.id),
    true,
  );
  for (const loser of [first, third]) {
    const told = releaseTexts(loser.phone);
    assert.equal(told.length, 1);
    assert.match(told[0].text, /pasirinko kita meistra/);
    assert.ok(told[0].text.length <= 160, "one SMS part");
    assert.ok(/^[\x20-\x7e]+$/.test(told[0].text), "plain alphabet");
  }
  assert.equal(releaseTexts(second.phone).length, 0);
  assert.ok(outbox.telegram.some((note) => note.includes("darbas ne jų")));

  // The customer then cancels: only the booked fixer hears, the others
  // already know the job is not theirs.
  resetOutbox();
  await setRequestStatus({ ref: request.id, status: "cancelled" });
  assert.equal(releaseTexts(first.phone).length, 0);
  assert.equal(releaseTexts(third.phone).length, 0);
  const off = releaseTexts(second.phone);
  assert.equal(off.length, 1);
  assert.match(off[0].text, /atsauke vizita.*vaziuoti nereikia/);
  assert.ok(off[0].text.length <= 160, "one SMS part");
});

test("a fixer the customer turns down is told, and not again later", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(2);
  await offerRequestToLeads(request, NOON);
  const [first, second] = await allLeadsSayYes(request.id);
  resetOutbox();
  await answerCustomerOffer(
    request.publicCode,
    await customerOfferId(request.id, first.id),
    false,
  );
  assert.equal(releaseTexts(first.phone).length, 1);
  assert.match(releaseTexts(first.phone)[0].text, /nepasirinko/);
  assert.equal(releaseTexts(second.phone).length, 0);
  await answerCustomerOffer(
    request.publicCode,
    await customerOfferId(request.id, second.id),
    true,
  );
  assert.equal(releaseTexts(first.phone).length, 1);
});

test("a cancelled request frees every fixer who said yes", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(2);
  await offerRequestToLeads(request, NOON);
  const fixers = await allLeadsSayYes(request.id);
  resetOutbox();
  await setRequestStatus({ ref: request.id, status: "cancelled" });
  for (const fixer of fixers) {
    const told = releaseTexts(fixer.phone);
    assert.equal(told.length, 1);
    assert.match(told[0].text, /atsauke uzklausa/);
    assert.ok(told[0].text.length <= 160, "one SMS part");
  }
});

test("a fixer who answers after the job is taken is not passed on", async () => {
  const request = await makeRequest(NOON);
  await makeLeads(2);
  await offerRequestToLeads(request, NOON);
  const first = await leadSaysYes(request.id);
  await answerCustomerOffer(
    request.publicCode,
    await customerOfferId(request.id, first.id),
    true,
  );
  resetOutbox();
  const late = await makePro();
  await db.insert(proOffers).values({
    id: "late-offer",
    requestId: request.id,
    proId: late.id,
    token: "late-offer-token-0000000000",
    status: "accepted",
  });
  const result = await autoOfferToCustomer(request.id, late.id);
  assert.equal(result?.sent, false);
  assert.equal(outbox.texts.length + outbox.emails.length, 0);
  assert.equal((await reload(request.id)).proId, first.id);
});

test("a rejected email still leaves the customer their text, and ops are told", async () => {
  const request = await makeRequest(NOON);
  providers.emailError = "The domain is not verified";
  await notifyRequestCreated(request);
  assert.equal(outbox.emails.length, 0);
  assert.equal(outbox.texts.filter((t) => t.to === request.phone).length, 1);
  assert.ok(outbox.telegram.some((note) => note.includes("neišsiųstas")));
});

test("the cold invitation skips fixers we are already talking to", async () => {
  // Three handymen get a job offer; a fourth wrote to us; a fifth is fresh.
  const offered = await makeLeads(3, "meistras");
  const request = await makeRequest(NOON, { category: "meistras" });
  assert.equal(await offerRequestToLeads(request, NOON), 3);
  const [wrote, fresh] = await makeLeads(2, "meistras");
  await recordSms("in", wrote.phone, "Kas cia?");
  resetOutbox();

  process.env.LEAD_INVITES_PER_DAY = "15";
  try {
    const round = await sendLeadInvites(NOON + 3 * 3_600_000);
    assert.equal(round.sent, 1);
  } finally {
    delete process.env.LEAD_INVITES_PER_DAY;
  }
  assert.deepEqual(
    outbox.texts.map((text) => text.to),
    [fresh.phone],
  );
  const phones = new Set(outbox.texts.map((text) => text.to));
  for (const lead of offered) assert.equal(phones.has(lead.phone), false);
});

test("a fixer who said no, or was just texted by hand, is not sent the next job", async () => {
  const [refuser, handTexted, free] = await makeLeads(3, "meistras");
  const first = await makeRequest(NOON, { category: "meistras" });
  assert.equal(await offerRequestToLeads(first, NOON, { limit: 1 }), 1);
  const asked = outbox.texts[0].to;
  // Whoever got the first job answers "busy" by text.
  assert.ok(await declineByReply(asked, NOON + 3_600_000));
  const others = [refuser, handTexted, free].filter((l) => l.phone !== asked);
  // One of the others gets a text typed by hand through the admin tools.
  await recordSms("out", others[0].phone, "Sveiki, ar dar domina?");
  resetOutbox();

  // Three days on (past the two-day rest of the lead row) a new job comes.
  const later = NOON + 3 * 24 * 3_600_000;
  const second = await makeRequest(later, { category: "meistras" });
  assert.equal(await offerRequestToLeads(second, later), 1);
  assert.deepEqual(
    outbox.texts.map((text) => text.to),
    [others[1].phone],
  );
});

test("a no to the invitation ends all texts to that fixer", async () => {
  const [lead] = await makeLeads(1, "meistras");
  process.env.LEAD_INVITES_PER_DAY = "5";
  try {
    assert.equal((await sendLeadInvites(NOON)).sent, 1);
  } finally {
    delete process.env.LEAD_INVITES_PER_DAY;
  }
  assert.ok(await declineByReply(lead.phone, NOON + 3_600_000));
  const [after] = await db
    .select()
    .from(fixerLeads)
    .where(eq(fixerLeads.id, lead.id));
  assert.equal(after.status, "stopped");
});

test("an invited fixer joins from their own link with one tap and then gets jobs as a fixer", async () => {
  const [lead] = await makeLeads(1, "meistras");
  process.env.LEAD_INVITES_PER_DAY = "5";
  try {
    const round = await sendLeadInvites(NOON);
    assert.equal(round.sent, 1);
  } finally {
    delete process.env.LEAD_INVITES_PER_DAY;
  }
  const [invite] = outbox.texts;
  assert.equal(invite.to, lead.phone);
  assert.ok(invite.text.includes(`atvaziuoja.test/k/${lead.id} `));

  // The link finds them; a made-up key finds nobody.
  assert.equal((await loadLeadByKey(lead.id))?.id, lead.id);
  assert.equal(await loadLeadByKey("no-such-lead-key"), null);
  assert.equal(await loadLeadByKey("x"), null);

  // One tap: a fixer with the trades they ticked. Unknown trades are dropped.
  const { pro, created } = await joinLead(lead, {
    name: " Jonas ",
    trades: ["meistras", "baldininkas", "kosmonautas"],
  });
  assert.equal(created, true);
  assert.equal(pro.name, "Jonas");
  assert.equal(pro.phone, lead.phone);
  assert.deepEqual(pro.trades, ["meistras", "baldininkas"]);
  assert.equal(pro.status, "new");
  const [after] = await db
    .select()
    .from(fixerLeads)
    .where(eq(fixerLeads.id, lead.id));
  assert.equal(after.status, "joined");

  // A second tap changes nothing and makes no second fixer.
  const again = await joinLead(after, { name: "Kitas", trades: ["valymas"] });
  assert.equal(again.created, false);
  assert.equal(again.pro.id, pro.id);
  assert.equal(again.pro.name, "Jonas");

  // From now on a job reaches them as a signed-up fixer, not as a lead.
  resetOutbox();
  const request = await makeRequest(NOON, {
    category: "meistras",
    problems: ["tv-montavimas"],
  });
  assert.equal(await offerRequestToLeads(request, NOON), 0);
  assert.equal((await offerRequestToPros(request)).length, 1);
  assert.equal(outbox.texts.filter((t) => t.to === lead.phone).length, 1);
});

test("nothing ticked on the join page keeps the trades from the fixer's ad", async () => {
  const [lead] = await makeLeads(1, "elektrikas");
  const { pro } = await joinLead(lead, { name: "", trades: [] });
  assert.equal(pro.name, lead.name);
  assert.deepEqual(pro.trades, ["elektrikas"]);
});

test("only numbers the site has dealt with count as known", async () => {
  const request = await makeRequest(NOON, { phone: "+370 (622) 26 000" });
  const fixer = await makePro();
  const [lead] = await makeLeads(1);
  assert.equal(await isKnownNumber("+37062226000"), true, request.phone);
  assert.equal(await isKnownNumber(fixer.phone), true);
  assert.equal(await isKnownNumber(lead.phone), true);
  assert.equal(await isKnownNumber("+37069999123"), false);
  // Someone we texted by hand is known from then on.
  await recordSms("out", "+37069999123", "Sveiki");
  assert.equal(await isKnownNumber("+37069999123"), true);
  assert.equal(await isKnownNumber("Regitra"), false);
});
