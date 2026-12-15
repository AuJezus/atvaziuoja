import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ageLabel,
  buildQueue,
  groupFor,
  isAbandoned,
  isStale,
  rankPros,
} from "./admin-queue";
import {
  fallbackReply,
  fallbackTriage,
  sanitizeReply,
  sanitizeTriage,
} from "./triage-rules";

const NOW = Date.UTC(2026, 11, 14, 12, 0, 0);
const HOUR = 60 * 60 * 1000;

function row(
  status: "new" | "reviewing" | "confirmed" | "done" | "cancelled",
  hoursAgo: number,
  extra: Record<string, unknown> = {},
) {
  const at = new Date(NOW - hoursAgo * HOUR);
  return {
    status,
    createdAt: at,
    updatedAt: at,
    urgency: "planuojama",
    aiTriage: null,
    ...extra,
  };
}

test("statuses map to the group that says what to do next", () => {
  assert.equal(groupFor("new"), "new");
  assert.equal(groupFor("reviewing"), "finding");
  assert.equal(groupFor("confirmed"), "closeout");
  assert.equal(groupFor("done"), null);
  assert.equal(groupFor("cancelled"), null);
});

test("a new request is overdue after an hour, a search after a day", () => {
  assert.equal(isStale(row("new", 0.5), NOW), false);
  assert.equal(isStale(row("new", 2), NOW), true);
  assert.equal(isStale(row("reviewing", 20), NOW), false);
  assert.equal(isStale(row("reviewing", 30), NOW), true);
  assert.equal(isStale(row("done", 500), NOW), false);
});

test("only long-unanswered requests without a visit count as abandoned", () => {
  assert.equal(isAbandoned(row("new", 24 * 3), NOW), false);
  assert.equal(isAbandoned(row("new", 24 * 5), NOW), true);
  assert.equal(isAbandoned(row("reviewing", 24 * 30), NOW), true);
  assert.equal(isAbandoned(row("confirmed", 24 * 200), NOW), false);
  assert.equal(isAbandoned(row("done", 24 * 200), NOW), false);
});

test("age reads as minutes, hours, then days", () => {
  assert.equal(ageLabel(20_000), "just now");
  assert.equal(ageLabel(12 * 60_000), "12 min");
  assert.equal(ageLabel(3 * HOUR), "3 h");
  assert.equal(ageLabel(72 * HOUR), "3 d");
});

test("queue hides finished work and puts urgent, then oldest, first", () => {
  const rows = [
    row("new", 1, { id: "planned-1h" }),
    row("new", 5, { id: "planned-5h" }),
    row("new", 0.1, { id: "urgent", urgency: "skubu" }),
    row("new", 9, {
      id: "spam",
      urgency: "skubu",
      aiTriage: { spamLikely: true, priority: "low" },
    }),
    row("done", 1, { id: "done" }),
    row("confirmed", 1, { id: "confirmed" }),
  ];
  const queue = buildQueue(rows, NOW);
  assert.deepEqual(
    queue.map((group) => group.id),
    ["new", "closeout"],
  );
  assert.deepEqual(
    queue[0].rows.map((r) => (r as { id?: string }).id),
    ["urgent", "planned-5h", "planned-1h", "spam"],
  );
});

test("fixers rank by trade, then area, then approval", () => {
  const pro = (id: string, extra: Record<string, unknown>) => ({
    id,
    trades: ["santechnika"],
    areas: ["zirmunai"],
    status: "new" as const,
    availability: [] as string[],
    ...extra,
  });
  const ranked = rankPros(
    [
      pro("wrong-trade", { trades: ["elektra"], status: "active" }),
      pro("trade-only", { areas: ["lazdynai"] }),
      pro("trade-area", {}),
      pro("trade-area-active", { status: "active" }),
      pro("trade-everywhere-urgent", {
        areas: ["all"],
        status: "active",
        availability: ["urgent"],
      }),
    ],
    { category: "santechnika", areaId: "zirmunai", urgent: true },
  );
  assert.deepEqual(
    ranked.map((entry) => entry.pro.id),
    [
      "trade-everywhere-urgent",
      "trade-area-active",
      "trade-area",
      "trade-only",
      "wrong-trade",
    ],
  );
  assert.equal(ranked[3].areaMatch, false);
  assert.equal(ranked[4].tradeMatch, false);
});

const request = {
  urgency: "siandien",
  description: null,
  aiSummary: null,
  aiSummaryLt: "Laša čiaupas virtuvėje.",
  imageUrls: null,
  aiDone: false,
  name: "Ona Petrauskienė",
  publicCode: "AB12",
};

test("fallback triage works with no AI and lists what is missing", () => {
  const triage = fallbackTriage(request, NOW);
  assert.equal(triage.source, "rules");
  assert.equal(triage.priority, "urgent");
  assert.equal(triage.summary, "Laša čiaupas virtuvėje.");
  assert.deepEqual(triage.missing, ["No photo", "Interview was not finished"]);
});

test("fallback reply uses the customer's language and promises no time", () => {
  assert.match(fallbackReply(request, "lt"), /^Sveiki, Ona, .*AB12/);
  assert.match(fallbackReply(request, "en"), /^Hello Ona, .*AB12/);
  assert.match(
    fallbackReply(request, "ru"),
    /^Здравствуйте, Она|^Здравствуйте, Ona/,
  );
  assert.match(fallbackReply(request, "de"), /^Sveiki/);
});

test("model output is bounded and cannot downgrade a same-day request", () => {
  const triage = sanitizeTriage(
    {
      summary: "x".repeat(900),
      priority: "low",
      spamLikely: false,
      missing: ["a", " ", "b", "c", "d", "e", "f"],
      nextStep: "Call the customer.",
      areaId: "atlantis",
    },
    { urgency: "skubu" },
    ["zirmunai"],
    NOW,
  );
  assert.equal(triage.summary.length, 400);
  assert.equal(triage.priority, "urgent");
  assert.equal(triage.missing.length, 5);
  assert.equal(triage.areaId, null);
  assert.equal(triage.source, "ai");
});

test("spam keeps the model's low priority even when marked urgent", () => {
  const triage = sanitizeTriage(
    {
      summary: "Test entry.",
      priority: "low",
      spamLikely: true,
      missing: [],
      nextStep: "Cancel it.",
      areaId: "zirmunai",
    },
    { urgency: "skubu" },
    ["zirmunai"],
    NOW,
  );
  assert.equal(triage.priority, "low");
  assert.equal(triage.areaId, "zirmunai");
});

test("an empty or runaway draft is replaced by the safe template", () => {
  assert.match(sanitizeReply("", request, "lt"), /^Sveiki, Ona/);
  assert.match(sanitizeReply("y".repeat(2000), request, "lt"), /^Sveiki, Ona/);
  const good = "Sveiki, Ona, gavome jūsų užklausą ir ieškome meistro.";
  assert.equal(sanitizeReply(`  ${good} `, request, "lt"), good);
});

test("admin rules: confirmed needs a fixer and a time", async () => {
  const { statusChangeProblem, dropsVisit, fixerIsOn, isClosed } =
    await import("./admin-rules");
  const bare = { meistrasName: null, arrivalWindow: null };
  const booked = { meistrasName: "Tomas", arrivalWindow: "Rytoj 14–16" };
  assert.equal(statusChangeProblem(bare, "confirmed"), "confirm-first");
  assert.equal(statusChangeProblem(booked, "confirmed"), null);
  assert.equal(statusChangeProblem(bare, "done"), null);
  assert.equal(statusChangeProblem(bare, "cancelled"), null);

  assert.equal(dropsVisit("confirmed", "reviewing"), true);
  assert.equal(dropsVisit("confirmed", "new"), true);
  assert.equal(dropsVisit("confirmed", "done"), false);
  assert.equal(dropsVisit("confirmed", "cancelled"), false);
  assert.equal(dropsVisit("reviewing", "new"), false);

  assert.equal(fixerIsOn("new"), true);
  assert.equal(fixerIsOn("active"), true);
  assert.equal(fixerIsOn("paused"), false);
  assert.equal(fixerIsOn("rejected"), false);

  assert.equal(isClosed("done"), true);
  assert.equal(isClosed("cancelled"), true);
  assert.equal(isClosed("confirmed"), false);
});

test("customers never see internal cancel reasons", async () => {
  const { customerCancelReason } = await import("./admin-rules");
  assert.equal(
    customerCancelReason("Closed without contact: no fixer was found in time"),
    null,
  );
  assert.equal(customerCancelReason("Cancelled by admin"), null);
  assert.equal(customerCancelReason("  "), null);
  assert.equal(customerCancelReason(null), null);
  assert.equal(
    customerCancelReason("Radau kitą meistrą"),
    "Radau kitą meistrą",
  );
});

test("a fixer named TESTAS… is our test account, others are not", async () => {
  const { isTestPro } = await import("./admin-rules");
  assert.equal(isTestPro({ name: "TESTAS Augustas" }), true);
  assert.equal(isTestPro({ name: " testas meistras" }), true);
  assert.equal(isTestPro({ name: "Tomas Testauskas" }), false);
});
