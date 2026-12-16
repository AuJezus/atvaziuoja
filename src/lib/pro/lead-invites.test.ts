import assert from "node:assert/strict";
import { test } from "node:test";
import type { FixerLead } from "@/db/schema";
import { LEAD_INVITE_TEXT, pickLeadsToInvite } from "./lead-invites";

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

test("invite is one plain SMS with the sign-up link and a way out", () => {
  assert.ok(LEAD_INVITE_TEXT.length <= 160);
  assert.match(LEAD_INVITE_TEXT, /^[\x20-\x7e]+$/);
  assert.match(LEAD_INVITE_TEXT, /atvaziuoja\.lt\/meistrams/);
  assert.match(LEAD_INVITE_TEXT, /STOP/);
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
