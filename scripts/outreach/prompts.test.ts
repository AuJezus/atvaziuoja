import { test } from "node:test";
import assert from "node:assert/strict";
import { hasForeignLinks, humanize, jobOffer, parseDecision, parseDispatch, parseInvite, plainInvite, withFooter } from "./prompts";
import type { Contact, RequestInfo } from "./types";

const c: Contact = {
  email: "info@a.lt", kind: "entity", legalForm: "UAB", aliases: [], name: "A, UAB", trade: "Plumber", tradeWord: "santechnikos",
  districts: "Vilnius", site: "", notes: "", status: "new", messages: [],
};

test("plain invite fills the trade and keeps the sign-up link", () => {
  const p = plainInvite(c);
  assert.match(p.body, /užklausas santechnikos darbams/);
  assert.match(p.body, /https:\/\/atvaziuoja\.lt\/meistrams/);
  assert.match(plainInvite({ ...c, tradeWord: "" }).body, /užklausas darbams/);
});

test("a tailored invite is rejected if it drops the link or adds an outside one", () => {
  const good = { subject: "S", body: "Laba diena, https://atvaziuoja.lt/meistrams" };
  assert.deepEqual(parseInvite(good, c), good);
  assert.deepEqual(parseInvite({ subject: "S", body: "be nuorodos" }, c), plainInvite(c));
  assert.deepEqual(parseInvite({ subject: "S", body: "https://atvaziuoja.lt/meistrams http://evil.example" }, c), plainInvite(c));
  assert.deepEqual(parseInvite("garbage", c), plainInvite(c));
});

test("only our own links are allowed", () => {
  assert.equal(hasForeignLinks("see https://atvaziuoja.lt/meistrams and https://www.atvaziuoja.lt"), false);
  assert.equal(hasForeignLinks("see https://atvaziuoja.lt.evil.com/x"), true);
  assert.equal(hasForeignLinks("no links"), false);
});

test("bad model answers become a hand-off, never an email", () => {
  assert.equal(parseDecision({ intent: "weird" }).intent, "needs_human");
  assert.equal(parseDecision(null).intent, "needs_human");
  assert.equal(parseDecision({ intent: "question", reply: "", summary: "x" }).intent, "needs_human");
  assert.equal(parseDecision({ intent: "agreed", reply: "go to http://x.com", summary: "x" }).reply, null);
  assert.deepEqual(parseDecision({ intent: "opt_out", reply: "ignored", summary: "s" }), { intent: "opt_out", reply: null, summary: "s" });
  assert.deepEqual(parseDecision({ intent: "agreed", reply: " Ačiū ", summary: "s" }), { intent: "agreed", reply: "Ačiū", summary: "s" });
});

test("footer adds signature and, for invitations, the opt-out line", () => {
  assert.match(withFooter("Labas", true), /Labas\n\nPagarbiai,[\s\S]+nenorite gauti/);
  assert.doesNotMatch(withFooter("Labas", false), /nenorite gauti/);
});

test("job offer fills every field, drops the price sentence when unknown", () => {
  const job = { where: "Žirmūnuose", what: "pakeisti maišytuvą", when: "trečiadienį 17–19 val.", price: "40-60" };
  const o = jobOffer(job);
  assert.equal(o.subject, "Darbas Žirmūnuose: pakeisti maišytuvą");
  assert.match(o.body, /klientą Žirmūnuose, kuriam reikia pakeisti maišytuvą\. Laikas: trečiadienį 17-19 val\. Preliminari kaina už darbą: 40-60 €\. Klientas moka/);
  assert.match(o.body, /https:\/\/atvaziuoja\.lt\/meistrams/);
  const noPrice = jobOffer({ ...job, price: "" });
  assert.match(noPrice.body, /17-19 val\. Klientas moka/);
  assert.doesNotMatch(o.subject + o.body + noPrice.body, /\{\{/);
});

test("dispatch answer: private address, unknown picks and invented prices are refused", () => {
  const req: RequestInfo = { code: "A1", category: "santechnikas", problems: ["teka-ciaupas"], description: "", urgency: "", address: "Žirmūnų g. 12-5", preferredDate: "", timeWindow: "", priceFrom: null, priceTo: null };
  const cands = [c, { ...c, email: "b@b.lt" }, { ...c, email: "c@c.lt" }];
  const ok = { where: "Žirmūnuose", what: "sutaisyti lašantį čiaupą", when: "", price: "abc", picks: ["B@b.lt", "stranger@x.lt", "info@a.lt", "b@b.lt", "c@c.lt"], reason: "r" };
  assert.deepEqual(parseDispatch(ok, req, cands, 2), { where: "Žirmūnuose", what: "sutaisyti lašantį čiaupą", when: "pagal susitarimą", price: "", picks: ["b@b.lt", "info@a.lt"], real: true, reason: "r" });
  assert.equal(parseDispatch({ ...ok, where: "Žirmūnų g. 12" }, req, cands, 2), null);
  assert.equal(parseDispatch({ ...ok, what: "žr. http://x.lt" }, req, cands, 2), null);
  assert.equal(parseDispatch({ ...ok, what: "" }, req, cands, 2), null);
  assert.equal(parseDispatch("junk", req, cands, 2), null);
  assert.equal(parseDispatch({ ...ok, price: "40-60" }, req, cands, 2)?.price, "40-60");
  // The site's own estimate always wins over the model.
  assert.equal(parseDispatch({ ...ok, price: "5" }, { ...req, priceFrom: 40, priceTo: 80 }, cands, 2)?.price, "40-80");
  assert.deepEqual(parseDispatch({ ...ok, picks: "x" }, req, cands, 2)?.picks, []);
});

test("outgoing text is scrubbed of long dashes, markdown and exclamation marks", () => {
  assert.equal(humanize("Sveiki! Tai — puiku – tikrai. Kaina 40–60 €, laikas 17 – 19 val."), "Sveiki. Tai - puiku - tikrai. Kaina 40-60 €, laikas 17-19 val.");
  assert.equal(humanize("**Svarbu:**\n• vienas\n* du\n# Antraštė"), "Svarbu:\n- vienas\n- du\nAntraštė");
  assert.equal(withFooter("Ačiū!! Iki — greito.", false).split("\n")[0], "Ačiū. Iki - greito.");
});
