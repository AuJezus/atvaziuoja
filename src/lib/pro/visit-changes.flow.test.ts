import { migrateTestDb, NOON, outbox, resetOutbox } from "../testing/flow-env";
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { proJobs, proOffers, requests, visitChanges } from "@/db/schema";
import { confirmVisit } from "@/lib/admin-service";
import { callerLink } from "@/lib/call-assistant";
import { timeValue, dayKey } from "@/lib/pro/time";
import {
  answerVisitChange,
  loadCustomerVisitChange,
  proposeVisitChange,
} from "@/lib/pro/visit-changes";
import { clearDb, makePro, makeRequest } from "../testing/fixtures";

/**
 * A booked fixer asks for another time, against a temporary database with
 * fake providers: nothing moves until the customer agrees.
 */

before(migrateTestDb);
beforeEach(async () => {
  resetOutbox();
  await clearDb();
});

const reload = async (id: string) =>
  (await db.select().from(requests).where(eq(requests.id, id)))[0];

async function bookedVisit() {
  const request = await makeRequest(NOON, { preferredDate: "2026-12-18" });
  const pro = await makePro({ email: null });
  const other = await makePro({ email: null });
  const token = nanoid(28);
  await db.insert(proOffers).values({
    id: nanoid(12),
    requestId: request.id,
    proId: pro.id,
    token,
    status: "accepted",
  });
  await confirmVisit({
    ref: request.id,
    proId: pro.id,
    arrivalWindow: "gruodžio 18 d., apie 11:00",
  });
  resetOutbox();
  return { request: await reload(request.id), pro, other, token };
}

/** Runs with the clock at noon on 2026-12-17, the day before the visit. */
async function at<T>(run: () => Promise<T>) {
  const realNow = Date.now;
  Date.now = () => Date.UTC(2026, 11, 17, 10, 0);
  try {
    return await run();
  } finally {
    Date.now = realNow;
  }
}

const textsTo = (phone: string) =>
  outbox.texts.filter((text) => text.to === phone);

test("only the booked fixer can ask, and only for a real future time", async () => {
  const { request, pro, other } = await bookedVisit();
  await at(async () => {
    assert.deepEqual(
      await proposeVisitChange({
        request,
        pro: other,
        day: "2026-12-19",
        time: "10:00",
      }),
      { error: "notYours" },
    );
    for (const [day, time] of [
      ["2026-12-16", "10:00"],
      ["2027-06-01", "10:00"],
      ["2026-12-19", "10:07"],
      ["2026-12-17", "09:00"],
      ["nope", "10:00"],
    ]) {
      assert.deepEqual(
        await proposeVisitChange({ request, pro, day, time }),
        { error: "badTime" },
        `${day} ${time}`,
      );
    }
    assert.deepEqual(
      await proposeVisitChange({
        request,
        pro,
        day: "2026-12-18",
        time: "11:00",
      }),
      { error: "sameTime" },
    );
  });
  assert.equal(outbox.texts.length, 0);
  assert.equal((await db.select().from(visitChanges)).length, 0);
});

test("the customer is asked, and agreeing moves the visit and tells the fixer", async () => {
  const { request, pro } = await bookedVisit();
  await at(async () => {
    const asked = await proposeVisitChange({
      request,
      pro,
      day: "2026-12-19",
      time: "14:30",
    });
    assert.ok("ok" in asked);
    const untouched = await reload(request.id);
    assert.equal(untouched.preferredDate, "2026-12-18", "nothing moved yet");
    assert.match(untouched.arrivalWindow ?? "", /11:00/);

    const [ask] = textsTo(request.phone);
    assert.match(ask.text, /perkelti vizit/);
    assert.match(ask.text, /14:30/);
    assert.equal(textsTo(pro.phone).length, 0);
    assert.ok(outbox.telegram.some((note) => /prašo perkelti/.test(note)));

    const shown = await loadCustomerVisitChange(untouched);
    assert.match(shown?.when ?? "", /19.*14:30/);
    resetOutbox();

    assert.deepEqual(
      await answerVisitChange("WRONG-CODE", asked.change.id, true),
      { error: "notFound" },
    );
    assert.deepEqual(
      await answerVisitChange(request.publicCode, asked.change.id, true),
      { ok: true },
    );
    assert.deepEqual(
      await answerVisitChange(request.publicCode, asked.change.id, false),
      { error: "offerGone" },
      "one answer only",
    );
  });
  const moved = await reload(request.id);
  assert.equal(moved.status, "confirmed");
  assert.equal(moved.preferredDate, "2026-12-19");
  assert.match(moved.arrivalWindow ?? "", /14:30/);
  const [job] = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, request.id));
  assert.equal(dayKey(job.startsAt!.getTime()), "2026-12-19");
  assert.equal(timeValue(job.startsAt!.getTime()), "14:30");
  const [told] = textsTo(pro.phone);
  assert.match(told.text, /klientas sutiko/);
  assert.match(told.text, /14:30/);
  assert.ok(told.text.length <= 160 && /^[\x20-\x7e]+$/.test(told.text));
  assert.equal(await loadCustomerVisitChange(moved), null);
});

test("a refusal keeps the agreed time and tells the fixer and the team", async () => {
  const { request, pro } = await bookedVisit();
  await at(async () => {
    const first = await proposeVisitChange({
      request,
      pro,
      day: "2026-12-19",
      time: "14:30",
    });
    const second = await proposeVisitChange({
      request,
      pro,
      day: "2026-12-20",
      time: "09:00",
    });
    assert.ok("ok" in first && "ok" in second);
    assert.deepEqual(
      await answerVisitChange(request.publicCode, first.change.id, true),
      { error: "offerGone" },
      "a replaced proposal cannot be agreed to",
    );
    resetOutbox();
    assert.deepEqual(
      await answerVisitChange(request.publicCode, second.change.id, false),
      { ok: true },
    );
  });
  const kept = await reload(request.id);
  assert.equal(kept.preferredDate, "2026-12-18");
  assert.match(kept.arrivalWindow ?? "", /11:00/);
  const [told] = textsTo(pro.phone);
  assert.match(told.text, /nesutiko/);
  assert.match(told.text, /11:00/);
  assert.ok(told.text.length <= 160 && /^[\x20-\x7e]+$/.test(told.text));
  assert.ok(outbox.telegram.some((note) => /NESUTIKO/.test(note)));
});

test("the phone assistant texts a booked fixer the link of their own job", async () => {
  const { request, pro, other, token } = await bookedVisit();
  const link = await callerLink(pro.phone, request.publicCode);
  assert.equal(link?.to, pro.phone);
  assert.match(link?.text ?? "", new RegExp(`/p/${token}$`));
  const stranger = await callerLink(other.phone, request.publicCode);
  assert.doesNotMatch(stranger?.text ?? "", new RegExp(token));
});
