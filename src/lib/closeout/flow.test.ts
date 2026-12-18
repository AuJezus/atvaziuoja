import { migrateTestDb, NOON, outbox, resetOutbox } from "../testing/flow-env";
import assert from "node:assert/strict";
import { afterEach, before, beforeEach, test } from "node:test";
import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { jobCloseouts, proJobs, proOffers, requests } from "@/db/schema";
import { confirmVisit } from "@/lib/admin-service";
import {
  adminCloseOut,
  askDueCloseouts,
  closeOutDone,
  closeOutFromDashboard,
  closeOutNotDone,
  handleCloseoutReply,
  loadCustomerAftercare,
  loadPublicReviews,
  moveVisit,
  reportProblem,
  setReviewHidden,
  submitReview,
} from "@/lib/closeout/service";
import { REMIND_AFTER_MS } from "@/lib/closeout/texts";
import { clearDb, makePro, makeRequest } from "../testing/fixtures";

/**
 * After the visit, against a temporary database with fake providers: who is
 * asked and told what when a job is closed, and that nothing goes out twice.
 */

before(migrateTestDb);
beforeEach(async () => {
  resetOutbox();
  await clearDb();
  // The texted question is opt-in; most tests here are about it.
  process.env.CLOSEOUT_ASKS = "on";
});
afterEach(() => {
  delete process.env.REVIEW_REQUESTS_AUTO;
  delete process.env.CLOSEOUT_ASKS;
});

const HOUR = 3_600_000;
/** The visit is booked for 2026-12-18 11:00 in Vilnius. */
const VISIT = Date.UTC(2026, 11, 18, 9, 0);

const reload = async (id: string) =>
  (await db.select().from(requests).where(eq(requests.id, id)))[0];

/** A request with a fixer booked through an accepted offer. */
async function bookedVisit(over: Parameters<typeof makeRequest>[1] = {}) {
  const request = await makeRequest(NOON, over);
  const pro = await makePro({ email: null });
  await db.insert(proOffers).values({
    id: nanoid(12),
    requestId: request.id,
    proId: pro.id,
    token: nanoid(28),
    status: "accepted",
    quote: "80 €",
  });
  await confirmVisit({
    ref: request.id,
    proId: pro.id,
    arrivalWindow: "gruodžio 18 d., apie 11:00",
  });
  resetOutbox();
  return { request: await reload(request.id), pro };
}

const textsTo = (phone: string) =>
  outbox.texts.filter((text) => text.to === phone);
const emailsTo = (email: string) =>
  outbox.emails.filter((mail) => mail.to === email);

test("the fixer is asked once after the visit, reminded once, then left alone", async () => {
  const { request, pro } = await bookedVisit();

  assert.equal((await askDueCloseouts(VISIT + HOUR)).length, 0, "too early");
  assert.equal(outbox.texts.length, 0);

  const first = VISIT + 4 * HOUR;
  assert.equal((await askDueCloseouts(first)).length, 1);
  const [ask] = textsTo(pro.phone);
  assert.match(
    ask.text,
    new RegExp(`ar darbas ${request.publicCode} atliktas`),
  );
  assert.match(ask.text, /atvaziuoja\.test\/p\/[\w-]{28}$/);
  assert.ok(ask.text.length <= 160, "one SMS part");
  assert.ok(/^[\x20-\x7e]+$/.test(ask.text), "plain alphabet");
  assert.equal(textsTo(request.phone).length, 0, "the customer hears nothing");

  assert.equal((await askDueCloseouts(first + HOUR)).length, 0);
  assert.equal((await askDueCloseouts(first + REMIND_AFTER_MS)).length, 1);
  assert.equal(
    (await askDueCloseouts(first + 5 * REMIND_AFTER_MS)).length,
    0,
    "no third text",
  );
  assert.equal(textsTo(pro.phone).length, 2);
  assert.equal((await reload(request.id)).status, "confirmed");
});

test("without CLOSEOUT_ASKS=on no fixer is texted", async () => {
  await bookedVisit();
  delete process.env.CLOSEOUT_ASKS;
  assert.equal((await askDueCloseouts(VISIT + 4 * HOUR)).length, 0);
  assert.equal(outbox.texts.length, 0);
});

test("a texted price closes the job and asks the customer for a review once", async () => {
  const { request, pro } = await bookedVisit();
  await askDueCloseouts(VISIT + 4 * HOUR);
  resetOutbox();

  // Before the question nothing is read as an answer; a time is not a price.
  const unclear = await handleCloseoutReply(pro.phone, "busiu 10:30");
  assert.equal(unclear?.handled, false);
  assert.equal((await reload(request.id)).status, "confirmed");

  const reply = await handleCloseoutReply(pro.phone, "Atlikta, 85 eur");
  assert.deepEqual(
    {
      handled: reply?.handled,
      price: reply && "price" in reply && reply.price,
    },
    { handled: true, price: 85 },
  );
  const closed = await reload(request.id);
  assert.equal(closed.status, "done");
  const [job] = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, request.id));
  assert.equal(job.status, "done");
  assert.equal(job.price, 85);
  assert.ok(job.doneAt);
  const [row] = await db
    .select()
    .from(jobCloseouts)
    .where(eq(jobCloseouts.requestId, request.id));
  assert.equal(row.outcome, "done");
  assert.equal(row.finalPrice, 85);
  assert.equal(row.via, "sms");

  assert.equal(emailsTo(request.email).length, 1);
  assert.equal(textsTo(request.phone).length, 1);
  assert.match(textsTo(request.phone)[0].text, /Ivertinkite/);
  assert.match(textsTo(request.phone)[0].text, /uzklausa\/ATV-TEST\d+$/);
  assert.ok(outbox.telegram.some((text) => text.includes("darbas atliktas")));

  // A second answer, or a correction, never messages the customer again.
  assert.equal(await handleCloseoutReply(pro.phone, "85"), null);
  await closeOutDone({ request: closed, price: 90, via: "dashboard" });
  assert.equal(emailsTo(request.email).length, 1);
  assert.equal(textsTo(request.phone).length, 1);
  const [corrected] = await db
    .select()
    .from(jobCloseouts)
    .where(eq(jobCloseouts.requestId, request.id));
  assert.equal(corrected.finalPrice, 90);
  assert.equal(outbox.unexpected.length, 0);
});

test("a texted no closes nothing and alerts ops", async () => {
  const { request, pro } = await bookedVisit();
  await askDueCloseouts(VISIT + 4 * HOUR);
  resetOutbox();
  const reply = await handleCloseoutReply(pro.phone, "Ne");
  assert.equal(reply?.handled, true);
  assert.equal((await reload(request.id)).status, "confirmed");
  assert.equal(outbox.texts.length, 0);
  assert.equal(outbox.emails.length, 0);
  assert.ok(outbox.telegram.some((text) => text.includes("NEATLIKTAS")));
  assert.equal(
    (await askDueCloseouts(VISIT + 100 * HOUR)).length,
    0,
    "no reminder after a no",
  );
});

test("a fixer with two open questions is not guessed at", async () => {
  const first = await bookedVisit();
  const second = await makeRequest(NOON);
  await db.insert(proOffers).values({
    id: nanoid(12),
    requestId: second.id,
    proId: first.pro.id,
    token: nanoid(28),
    status: "accepted",
  });
  await confirmVisit({
    ref: second.id,
    proId: first.pro.id,
    arrivalWindow: "gruodžio 18 d., apie 12:00",
  });
  assert.equal((await askDueCloseouts(VISIT + 5 * HOUR)).length, 2);
  const reply = await handleCloseoutReply(first.pro.phone, "80");
  assert.equal(reply?.handled, false);
  assert.equal(reply?.codes.length, 2);
  assert.equal((await reload(first.request.id)).status, "confirmed");
  assert.equal((await reload(second.id)).status, "confirmed");
});

test("REVIEW_REQUESTS_AUTO=off closes the job without messaging the customer", async () => {
  const { request } = await bookedVisit();
  process.env.REVIEW_REQUESTS_AUTO = "off";
  await closeOutDone({ request, price: 60, via: "link" });
  assert.equal((await reload(request.id)).status, "done");
  assert.equal(emailsTo(request.email).length, 0);
  assert.equal(textsTo(request.phone).length, 0);
});

test("closing by hand asks for a review only when told to", async () => {
  const { request } = await bookedVisit();
  await adminCloseOut({
    ref: request.publicCode,
    outcome: "done",
    finalPrice: 70,
  });
  assert.equal(emailsTo(request.email).length, 0);
  assert.equal(textsTo(request.phone).length, 0);
  const other = await bookedVisit();
  await adminCloseOut({
    ref: other.request.publicCode,
    outcome: "done",
    askReview: true,
  });
  assert.equal(emailsTo(other.request.email).length, 1);
  assert.equal(textsTo(other.request.phone).length, 1);
});

test("the fixer could not come: back to the search, customer not messaged", async () => {
  const { request, pro } = await bookedVisit();
  await closeOutNotDone({ request, reason: "fixer_no_show", via: "link" });
  const after = await reload(request.id);
  assert.equal(after.status, "reviewing");
  assert.equal(after.proId, null);
  assert.equal(after.meistrasName, null);
  const [offer] = await db
    .select()
    .from(proOffers)
    .where(
      and(eq(proOffers.requestId, request.id), eq(proOffers.proId, pro.id)),
    );
  assert.equal(offer.status, "declined");
  const [job] = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, request.id));
  assert.equal(job.status, "cancelled");
  assert.equal(outbox.texts.length, 0);
  assert.equal(outbox.emails.length, 0);
  assert.ok(outbox.telegram.some((text) => text.includes("neatvyko")));

  // The next fixer booked on the same request is asked afresh.
  const next = await makePro({ email: null });
  await confirmVisit({
    ref: request.id,
    proId: next.id,
    arrivalWindow: "gruodžio 18 d., apie 11:00",
  });
  resetOutbox();
  assert.equal((await askDueCloseouts(VISIT + 4 * HOUR)).length, 1);
  assert.equal(textsTo(next.phone).length, 1);
});

test("the customer cancelled: closed quietly", async () => {
  const { request } = await bookedVisit();
  await closeOutNotDone({ request, reason: "customer_cancelled", via: "link" });
  const after = await reload(request.id);
  assert.equal(after.status, "cancelled");
  assert.equal(
    after.cancelReason,
    null,
    "no internal reason on the status page",
  );
  assert.equal(outbox.texts.length, 0);
  assert.equal(outbox.emails.length, 0);
});

test("a moved visit stays confirmed and is asked about after the new day", async () => {
  const { request, pro } = await bookedVisit();
  await askDueCloseouts(VISIT + 4 * HOUR);
  resetOutbox();
  const realNow = Date.now;
  Date.now = () => VISIT + 5 * HOUR;
  try {
    assert.equal(
      await moveVisit({ request, day: "2026-12-17" }),
      null,
      "not the past",
    );
    assert.equal(
      await moveVisit({ request, day: "2027-06-01" }),
      null,
      "not too far",
    );
    const moved = await moveVisit({ request, day: "2026-12-21" });
    assert.equal(moved?.status, "confirmed");
    assert.equal(moved?.preferredDate, "2026-12-21");
    assert.match(moved?.arrivalWindow ?? "", /gruodžio 21 d\..*11:00/);
  } finally {
    Date.now = realNow;
  }
  const [job] = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, request.id));
  assert.equal(job.startsAt?.toISOString(), "2026-12-21T09:00:00.000Z");
  assert.equal(outbox.texts.length, 0, "nobody is texted about the move");
  assert.equal((await askDueCloseouts(VISIT + 30 * HOUR)).length, 0);
  assert.equal(
    (await askDueCloseouts(Date.UTC(2026, 11, 21, 13, 0))).length,
    1,
  );
  assert.equal(textsTo(pro.phone).length, 1);
});

test("only the customer of a finished job reviews it, once, and it is public as written", async () => {
  const { request } = await bookedVisit({ name: "ona Onaitė" });
  assert.deepEqual(
    await submitReview(request.publicCode, { rating: "5", text: "Per anksti" }),
    { error: "notDone" },
  );
  assert.deepEqual(await submitReview("ATV-NERA", { rating: "5", text: "" }), {
    error: "notFound",
  });
  await closeOutDone({ request, price: 80, via: "link" });
  resetOutbox();
  assert.deepEqual(
    await submitReview(request.publicCode, { rating: "9", text: "" }),
    { error: "badRating" },
  );
  assert.equal(
    (await loadCustomerAftercare(await reload(request.id))).canReview,
    true,
  );
  assert.deepEqual(
    await submitReview(request.publicCode, {
      rating: "2",
      text: "  Vėlavo valandą.  ",
    }),
    { ok: true },
  );
  assert.deepEqual(
    await submitReview(request.publicCode, { rating: "5", text: "Dar kartą" }),
    { error: "exists" },
  );
  assert.ok(
    outbox.telegram.some((text) => text.includes("Naujas atsiliepimas")),
  );

  // A low rating is shown like any other; only the first name goes with it.
  let shown = await loadPublicReviews();
  assert.equal(shown.count, 1);
  assert.equal(shown.average, 2);
  assert.equal(shown.reviews[0].text, "Vėlavo valandą.");
  assert.equal(shown.reviews[0].authorName, "Ona");
  const aftercare = await loadCustomerAftercare(await reload(request.id));
  assert.equal(aftercare.canReview, false);
  assert.equal(aftercare.review?.rating, 2);

  await setReviewHidden(request.publicCode, true);
  shown = await loadPublicReviews();
  assert.deepEqual([shown.count, shown.average], [0, null]);
  await setReviewHidden(request.publicCode, false);
  assert.equal((await loadPublicReviews()).count, 1);
});

test("the customer's no-show report reaches ops once and only after the visit time", async () => {
  const { request } = await bookedVisit();
  const realNow = Date.now;
  try {
    Date.now = () => VISIT - HOUR;
    assert.deepEqual(await reportProblem(request.publicCode, "no_show"), {
      error: "notFound",
    });
    Date.now = () => VISIT + HOUR;
    assert.deepEqual(await reportProblem(request.publicCode, "else"), {
      error: "notFound",
    });
    assert.deepEqual(await reportProblem(request.publicCode, "no_show"), {
      ok: true,
    });
    assert.deepEqual(await reportProblem(request.publicCode, "no_show"), {
      ok: true,
    });
  } finally {
    Date.now = realNow;
  }
  assert.equal(
    outbox.telegram.filter((text) => text.includes("meistras neatvyko")).length,
    1,
  );
  assert.equal(outbox.texts.length, 0);
  assert.equal((await reload(request.id)).status, "confirmed");
});

test("finishing the job in the account closes the request; an early invoice does not", async () => {
  const { request, pro } = await bookedVisit();
  const [job] = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, request.id));
  const other = await makePro();
  const realNow = Date.now;
  try {
    Date.now = () => VISIT - HOUR;
    assert.equal(
      await closeOutFromDashboard({
        proId: pro.id,
        jobId: job.id,
        price: 120,
        onlyAfterVisit: true,
      }),
      false,
    );
    assert.equal((await reload(request.id)).status, "confirmed");
    Date.now = () => VISIT + HOUR;
    assert.equal(
      await closeOutFromDashboard({ proId: other.id, jobId: job.id, price: 1 }),
      false,
      "another fixer cannot close it",
    );
    assert.equal(
      await closeOutFromDashboard({
        proId: pro.id,
        jobId: job.id,
        price: 120,
        onlyAfterVisit: true,
      }),
      true,
    );
  } finally {
    Date.now = realNow;
  }
  assert.equal((await reload(request.id)).status, "done");
  const [row] = await db
    .select()
    .from(jobCloseouts)
    .where(eq(jobCloseouts.requestId, request.id));
  assert.equal(row.finalPrice, 120);
  assert.equal(row.via, "dashboard");
  assert.equal(emailsTo(request.email).length, 1);
  assert.equal(textsTo(request.phone).length, 1);
  assert.equal(textsTo(pro.phone).length, 0, "the fixer is not texted");
});
