import { migrateTestDb, NOON, resetOutbox } from "../testing/flow-env";
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { jobCloseouts, proOffers, pros, requests } from "@/db/schema";
import { confirmVisit } from "@/lib/admin-service";
import { closeOutDone, closeOutNotDone } from "@/lib/closeout/service";
import {
  groupPrices,
  loadPriceData,
  median,
  quoteRange,
  roughHours,
} from "@/lib/closeout/prices";
import { clearDb, makePro, makeRequest } from "../testing/fixtures";

before(migrateTestDb);
beforeEach(async () => {
  resetOutbox();
  await clearDb();
});

test("a fixer's typed quote is read as euros", () => {
  assert.deepEqual(quoteRange("80"), { from: 80, to: 80 });
  assert.deepEqual(quoteRange("80 €"), { from: 80, to: 80 });
  assert.deepEqual(quoteRange("65,50 eur"), { from: 65.5, to: 65.5 });
  assert.deepEqual(quoteRange("250-300 €"), { from: 250, to: 300 });
  assert.deepEqual(quoteRange("nuo 50 iki 40"), { from: 40, to: 50 });
  assert.equal(quoteRange("40 €/val."), null, "an hourly rate is no total");
  assert.equal(quoteRange("susitarsime vietoje"), null);
  assert.equal(quoteRange("2 val. po 30 eur, medziagos 15"), null);
  assert.equal(quoteRange(null), null);
});

test("median", () => {
  assert.equal(median([]), null);
  assert.equal(median([90, 50, 70]), 70);
  assert.equal(median([50, 60]), 55);
});

test("a rough duration only when the fixer closed the job the same day", () => {
  const visitAt = new Date(Date.UTC(2026, 11, 18, 9, 0));
  const after = (hours: number) =>
    new Date(visitAt.getTime() + hours * 3_600_000);
  assert.equal(roughHours({ visitAt, closedAt: after(2.1), via: "link" }), 2);
  assert.equal(roughHours({ visitAt, closedAt: after(30), via: "link" }), null);
  assert.equal(roughHours({ visitAt, closedAt: after(2), via: "admin" }), null);
  assert.equal(roughHours({ visitAt, closedAt: after(-1), via: "sms" }), null);
  assert.equal(
    roughHours({ visitAt: null, closedAt: after(1), via: "link" }),
    null,
  );
});

async function booked(
  quote: string,
  over: Parameters<typeof makeRequest>[1] = {},
) {
  const request = await makeRequest(NOON, over);
  const pro = await makePro();
  await db.insert(proOffers).values({
    id: nanoid(12),
    requestId: request.id,
    proId: pro.id,
    token: nanoid(28),
    status: "accepted",
    quote,
  });
  await confirmVisit({
    ref: request.id,
    proId: pro.id,
    arrivalWindow: "gruodžio 18 d., apie 11:00",
  });
  const [row] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, request.id));
  return { request: row, pro };
}

test("the dataset: estimate, quote and final price per job type", async () => {
  const tap = { estimatedPriceFrom: 40, estimatedPriceTo: 70 };
  const a = await booked("60 €", tap);
  const b = await booked("50-70", tap);
  const c = await booked("90", tap);
  const waiting = await booked("45", tap);
  const other = await booked("120 €", {
    category: "elektrikas",
    problems: ["rozetes"],
    aiPriceFrom: 100,
    aiPriceTo: 150,
    estimatedPriceFrom: 20,
    estimatedPriceTo: 30,
  });
  const test_ = await booked("10", tap);
  // Test fixers cannot be booked; cover a fixer renamed to one afterwards.
  await db
    .update(pros)
    .set({ name: "TESTAS Jonas" })
    .where(eq(pros.id, test_.pro.id));
  const noShow = await booked("75", tap);

  await closeOutDone({
    request: a.request,
    price: 60,
    via: "link",
    askReview: false,
  });
  await closeOutDone({
    request: b.request,
    price: 35,
    via: "dashboard",
    askReview: false,
  });
  await closeOutDone({
    request: c.request,
    price: 95.5,
    via: "admin",
    askReview: false,
  });
  await closeOutDone({
    request: other.request,
    price: 180,
    via: "link",
    askReview: false,
  });
  await closeOutDone({
    request: test_.request,
    price: 10,
    via: "link",
    askReview: false,
  });
  await closeOutNotDone({
    request: noShow.request,
    reason: "fixer_no_show",
    via: "admin",
  });
  // The fixer closed job A two hours after arriving.
  await db
    .update(jobCloseouts)
    .set({ answeredAt: new Date(Date.UTC(2026, 11, 18, 11, 0)) })
    .where(eq(jobCloseouts.requestId, a.request.id));
  // Job B was closed days later, so its duration says nothing. Without a
  // fixed time it is "now", which counts as a duration on the visit day.
  await db
    .update(jobCloseouts)
    .set({ answeredAt: new Date(Date.UTC(2026, 11, 21, 11, 0)) })
    .where(eq(jobCloseouts.requestId, b.request.id));

  // Job B was closed days later, which says nothing about its length. Set
  // here so the test does not depend on the day it runs.
  await db
    .update(jobCloseouts)
    .set({ answeredAt: new Date(Date.UTC(2026, 11, 21, 11, 0)) })
    .where(eq(jobCloseouts.requestId, b.request.id));

  const data = await loadPriceData();
  const codes = data.rows.map((row) => row.code);
  assert.equal(data.rows.length, 5);
  assert.ok(!codes.includes(test_.request.publicCode), "test fixers left out");
  assert.ok(!codes.includes(noShow.request.publicCode), "a no-show is no job");

  const rowA = data.rows.find((row) => row.code === a.request.publicCode)!;
  assert.deepEqual(rowA.estimate, { from: 40, to: 70 });
  assert.deepEqual(rowA.quote, { from: 60, to: 60 });
  assert.equal(rowA.finalPrice, 60);
  assert.equal(rowA.roughHours, 2);
  assert.equal(rowA.fixer, a.pro.name);

  const open = data.rows.find(
    (row) => row.code === waiting.request.publicCode,
  )!;
  assert.equal(open.finalPrice, null, "booked, not done yet: quote only");
  assert.deepEqual(open.quote, { from: 45, to: 45 });

  const el = data.rows.find((row) => row.code === other.request.publicCode)!;
  assert.deepEqual(el.estimate, { from: 100, to: 150 }, "the estimate shown");

  const groups = groupPrices(data.rows);
  assert.deepEqual(
    groups.map((group) => [
      group.category,
      group.problemIds.join("+"),
      group.jobs,
    ]),
    [
      ["santechnikas", "", 4],
      ["santechnikas", "teka-ciaupas", 4],
      ["elektrikas", "", 1],
      ["elektrikas", "rozetes", 1],
    ],
  );
  const taps = groups[1];
  assert.equal(taps.withFinalPrice, 3);
  assert.equal(taps.finalMin, 35);
  assert.equal(taps.finalMedian, 60);
  assert.equal(taps.finalMax, 95.5);
  assert.equal(taps.quoteMedian, 60);
  assert.equal(taps.estimateMedian, 55);
  assert.deepEqual(
    [taps.belowEstimate, taps.insideEstimate, taps.aboveEstimate],
    [1, 1, 1],
  );
  assert.equal(taps.roughHoursMedian, 2);
  assert.equal(data.all.jobs, 5);
  assert.equal(data.all.withFinalPrice, 4);
});

test("an empty dataset", async () => {
  const data = await loadPriceData();
  assert.deepEqual(data.rows, []);
  assert.deepEqual(data.groups, []);
  assert.equal(data.all.finalMedian, null);
});
