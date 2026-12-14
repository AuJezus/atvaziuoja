import { test } from "node:test";
import assert from "node:assert/strict";
import {
  batchIsDue,
  extractJson,
  isAutoReply,
  classify,
  eligibleForJob,
  legalForm,
  looksLikeOptOut,
  matchContact,
  parseCsv,
  pickBatch,
  replySubject,
  stripQuoted,
  vilniusNow,
} from "./logic";
import type { Contact } from "./types";

const contact = (over: Partial<Contact>): Contact => ({
  email: "info@a.lt",
  kind: "entity",
  legalForm: "UAB",
  aliases: [],
  name: "A, UAB",
  trade: "Plumber",
  tradeWord: "santechnikos",
  districts: "Vilnius",
  site: "",
  notes: "",
  status: "new",
  messages: [],
  ...over,
});

test("legal persons and natural persons are told apart by the name", () => {
  assert.equal(legalForm("Voltmetras, MB"), "MB");
  assert.equal(legalForm("UAB Renovas"), "UAB");
  assert.equal(legalForm("Jūsų elektrikas, IĮ"), "IĮ");
  assert.equal(legalForm("Sanoma, MB (Meistras į namus)"), "MB");
  assert.equal(legalForm("Santechnikos Profai"), "");
  assert.equal(legalForm("MBA kursai"), "");
  assert.equal(classify({ name: "Voltmetras, MB", email: "info@v.lt" }), "entity");
  assert.equal(classify({ name: "Jonas santechnikas", email: "j@gmail.com" }), "person");
  assert.equal(classify({ name: "X, UAB", email: "" }), null);
});

test("csv parser handles quotes, commas and newlines", () => {
  const rows = parseCsv('name,notes\n"A, UAB","line1\nline2 ""q"""\nB,\n');
  assert.deepEqual(rows, [
    { name: "A, UAB", notes: 'line1\nline2 "q"' },
    { name: "B", notes: "" },
  ]);
});

test("vilnius time is used regardless of host zone", () => {
  // 2026-12-15 07:30 UTC is 09:30 in Vilnius (UTC+2 in winter), a Tuesday.
  const v = vilniusNow(new Date("2026-12-15T07:30:00Z"));
  assert.deepEqual(v, { date: "2026-12-15", hour: 9, weekend: false });
});

test("batch is due once per weekday inside business hours", () => {
  const tue = new Date("2026-12-15T07:30:00Z");
  assert.equal(batchIsDue({ lastBatchDate: null }, tue, 9), true);
  assert.equal(batchIsDue({ lastBatchDate: "2026-12-15" }, tue, 9), false);
  assert.equal(batchIsDue({ lastBatchDate: "2026-12-14" }, tue, 9), true);
  assert.equal(batchIsDue({ lastBatchDate: null }, new Date("2026-12-15T06:30:00Z"), 9), false);
  assert.equal(batchIsDue({ lastBatchDate: null }, new Date("2026-12-15T16:00:00Z"), 9), false);
  assert.equal(batchIsDue({ lastBatchDate: null }, new Date("2026-12-19T08:00:00Z"), 9), false);
});

test("batch: individuals first, then MB, then bigger companies", () => {
  const person = (email: string) => contact({ email, kind: "person", legalForm: "" });
  const list = [
    contact({ email: "uab@a.lt", legalForm: "UAB" }),
    contact({ email: "mb@a.lt", legalForm: "MB" }),
    person("plumber@a.lt"),
    person("sparky@a.lt"),
    contact({ email: "done@a.lt", legalForm: "MB", status: "contacted" }),
    contact({ email: "out@a.lt", legalForm: "MB", status: "opted_out" }),
  ];
  const emails = (l: Contact[]) => l.map((c) => c.email);
  assert.deepEqual(emails(pickBatch(list, { limit: 10, target: "all" })), ["plumber@a.lt", "sparky@a.lt", "mb@a.lt", "uab@a.lt"]);
  assert.deepEqual(emails(pickBatch(list, { limit: 3, target: "all" })), ["plumber@a.lt", "sparky@a.lt", "mb@a.lt"]);
  assert.deepEqual(emails(pickBatch(list, { limit: 10, target: "entities" })), ["mb@a.lt", "uab@a.lt"]);
  assert.deepEqual(pickBatch(list, { limit: 0, target: "all" }), []);
});

test("job offers skip closed contacts and anyone mailed in the last 3 days without a reply", () => {
  const now = new Date("2026-12-15T10:00:00Z");
  const out = (at: string) => [{ dir: "out" as const, at, subject: "s", text: "t" }];
  assert.equal(eligibleForJob(contact({}), now), true);
  assert.equal(eligibleForJob(contact({ status: "agreed" }), now), true);
  assert.equal(eligibleForJob(contact({ status: "talking" }), now), true);
  assert.equal(eligibleForJob(contact({ status: "contacted", messages: out("2026-12-14T10:00:00Z") }), now), false);
  assert.equal(eligibleForJob(contact({ status: "contacted", messages: out("2026-12-10T10:00:00Z") }), now), true);
  for (const status of ["opted_out", "bounced", "declined", "handoff", "skipped"] as const) {
    assert.equal(eligibleForJob(contact({ status }), now), false, status);
  }
});

test("opt-out phrases are caught, normal replies are not", () => {
  for (const t of ["Ne", "ne.", "Prašau neberašykite", "Nebesiųskite laiškų", "Atsisakau", "unsubscribe", "Prašome pašalinkite mus iš sąrašo", "STOP"]) {
    assert.equal(looksLikeOptOut(t), true, t);
  }
  for (const t of ["Sveiki, skamba įdomiai. Kiek tai kainuoja?", "Ne visai supratau, kaip tai veikia?", "Taip, norime prisijungti"]) {
    assert.equal(looksLikeOptOut(t), false, t);
  }
});

test("opt-out check ignores our own quoted opt-out line", () => {
  const text = "Skamba gerai, užsiregistruosim.\n\n2026-12-15 10:00, Augustas rašė:\n> Jei nenorite gauti mūsų laiškų, atsakykite „Ne“\n> unsubscribe";
  assert.equal(looksLikeOptOut(text), false);
});

test("quoted history is stripped", () => {
  assert.equal(stripQuoted("Labas\nGerai\n\nOn Mon, 14 Dec 2026 at 10:00, X <x@y.lt> wrote:\n> old"), "Labas\nGerai");
  assert.equal(stripQuoted("Taip\n> quoted\nIr dar"), "Taip\nIr dar");
});

test("auto replies and bounces are detected", () => {
  assert.equal(isAutoReply(new Map([["auto-submitted", "auto-replied"]]), "info@a.lt"), true);
  assert.equal(isAutoReply(new Map([["auto-submitted", "no"]]), "info@a.lt"), false);
  assert.equal(isAutoReply(new Map(), "MAILER-DAEMON@mail.a.lt"), true);
  assert.equal(isAutoReply(new Map(), "jonas@a.lt"), false);
});

test("incoming mail is matched by address, alias, then by reference", () => {
  const a = contact({ email: "info@a.lt", messages: [{ dir: "out", at: "", subject: "s", text: "t", messageId: "<m1@x>" }] });
  const b = contact({ email: "info@b.lt", aliases: ["boss@b.lt"] });
  assert.equal(matchContact([a, b], "Info@A.lt", []), a);
  assert.equal(matchContact([a, b], "boss@b.lt", []), b);
  assert.equal(matchContact([a, b], "jonas@gmail.com", ["<m1@x>"]), a);
  assert.equal(matchContact([a, b], "stranger@gmail.com", ["<zzz@x>"]), undefined);
  assert.equal(matchContact([a, b], "stranger@gmail.com", []), undefined);
});

test("reply subject and json extraction", () => {
  assert.equal(replySubject("Užsakymai"), "Re: Užsakymai");
  assert.equal(replySubject("RE: Užsakymai"), "RE: Užsakymai");
  assert.deepEqual(extractJson('Here:\n```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => extractJson("nothing"));
});
