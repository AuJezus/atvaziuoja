import assert from "node:assert/strict";
import { test } from "node:test";
import type { FixerLead } from "@/db/schema";
import {
  inviteRank,
  isQuietDay,
  leadInviteText,
  leadOwnName,
  pickLeadsToInvite,
} from "./lead-invites";

function lead(id: string, over: Partial<FixerLead> = {}): FixerLead {
  return {
    id,
    name: id,
    phone: `+3706000000${id}`,
    trades: ["meistras"],
    onlyProblems: null,
    source: null,
    status: "new",
    unanswered: 0,
    lastSmsAt: null,
    invitedAt: null,
    createdAt: new Date(1000),
    ...over,
  };
}

test("invite is one plain SMS with the lead's own join link and a way out", () => {
  // The longest id a lead can have: nanoid(12) with its widest characters.
  const text = leadInviteText("W_-WWWWWWWWW", "https://atvaziuoja.lt");
  assert.ok(text.length <= 160, String(text.length));
  assert.match(text, /^[\x20-\x7e]+$/);
  assert.match(text, /atvaziuoja\.lt\/k\/W_-WWWWWWWWW /);
  assert.match(text, /STOP/);
});

test("handymen are invited first, one-job specialists behind generalists", () => {
  const all = [
    lead("1", { trades: ["valymas"] }),
    lead("2", { trades: ["santechnikas"] }),
    lead("3", { trades: ["meistras"], onlyProblems: ["spynu-keitimas"] }),
    lead("4", { trades: ["baldininkas", "meistras"] }),
    lead("5", { trades: ["baldininkas"] }),
    lead("6", { trades: ["elektrikas"], createdAt: new Date(500) }),
  ];
  assert.deepEqual(
    pickLeadsToInvite(all, new Set(), 10).map((l) => l.id),
    ["4", "3", "6", "2", "5", "1"],
  );
  assert.ok(inviteRank(all[3]) < inviteRank(all[2]));
});

test("only fresh leads are invited, once, up to the daily limit", () => {
  const all = [
    lead("1"),
    lead("2", { invitedAt: new Date() }),
    lead("3", { status: "stopped" }),
    lead("4", { status: "joined" }),
    lead("5"),
    lead("6"),
    lead("7"),
  ];
  const picked = pickLeadsToInvite(all, new Set([all[4].phone]), 2);
  assert.deepEqual(
    picked.map((l) => l.id),
    ["1", "6"],
  );
});

test("a lead we are already talking to does not get the cold invitation", () => {
  const now = Date.UTC(2026, 11, 18, 9, 0);
  const hour = 3_600_000;
  const all = [
    // Texted a job offer this morning.
    lead("1", { lastSmsAt: new Date(now - 3 * hour) }),
    // Texted by hand (not on the lead row), seen in the text history.
    lead("2"),
    // Answered an offer on its link days ago.
    lead("3", { lastSmsAt: new Date(now - 20 * 24 * hour) }),
    // Last job text long ago, never a word back: may be invited.
    lead("4", { lastSmsAt: new Date(now - 8 * 24 * hour) }),
    lead("5"),
  ];
  const picked = pickLeadsToInvite(all, new Set(), 10, {
    now,
    inTouch: new Set([all[1].phone, all[2].phone]),
  });
  assert.deepEqual(
    picked.map((l) => l.id),
    ["4", "5"],
  );
});

test("no invitations over Christmas and New Year, Vilnius time", () => {
  assert.equal(isQuietDay(Date.UTC(2026, 11, 23, 8, 30)), false);
  assert.equal(isQuietDay(Date.UTC(2026, 11, 24, 8, 30)), true);
  assert.equal(isQuietDay(Date.UTC(2026, 11, 26, 8, 30)), true);
  assert.equal(isQuietDay(Date.UTC(2026, 11, 28, 8, 30)), false);
  // 23:30 UTC on the 23rd is already the 24th in Vilnius.
  assert.equal(isQuietDay(Date.UTC(2026, 11, 23, 23, 30)), true);
});

test("the join page pre-fills a real name, not the label of an ad", () => {
  assert.equal(leadOwnName("Meistras į namus (skelbiu.lt 85850190)"), "");
  assert.equal(leadOwnName("Santechnikas, 28 m. patirtis (skelbiu.lt 1)"), "");
  assert.equal(leadOwnName("Elektrikas Vilniuje (Linksmoji g.)"), "");
  assert.equal(leadOwnName("Ignas (santechnikas / meistras į namus)"), "Ignas");
  assert.equal(leadOwnName("Meistras Edvardas (Edvardas Baškys)"), "");
  assert.equal(leadOwnName("FIXUP"), "FIXUP");
  assert.equal(leadOwnName("Siarhei Sakun (santechnikas)"), "Siarhei Sakun");
});
