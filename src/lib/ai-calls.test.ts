import assert from "node:assert/strict";
import { test } from "node:test";
import {
  callDraftValues,
  callFollowUpText,
  callSorryText,
  callSummary,
  isCallAgent,
  parseCallResult,
} from "./ai-calls";

test("only the agent holding the secret may report a call", () => {
  const env = { AI_CALL_SECRET: "s3cret" };
  assert.ok(isCallAgent("Bearer s3cret", env));
  assert.ok(!isCallAgent("Bearer wrong!", env));
  assert.ok(!isCallAgent(null, env));
  assert.ok(!isCallAgent("Bearer ", {}), "off while no secret is set");
});

test("a full report becomes a Telegram note with the job and the talk", () => {
  const result = parseCallResult({
    caller: "+37061234567",
    seconds: 94.6,
    job: {
      problem: " Laša čiaupas ",
      address: "Žirmūnų g. 1",
      when: "rytoj",
      name: "Ona",
    },
    transcript: [
      { who: "caller", text: "Laša čiaupas virtuvėje" },
      { who: "ai", text: "Koks adresas?" },
      { who: "system", text: "ignored" },
    ],
  });
  assert.equal(result?.job?.problem, "Laša čiaupas");
  assert.equal(result?.transcript.length, 2);
  const note = callSummary(result!);
  assert.match(note, /nuo \+37061234567 \(95 s\)/);
  assert.match(note, /🔧 Laša čiaupas\n📍 Žirmūnų g\. 1\n🕐 rytoj\n👤 Ona/);
  assert.match(note, /Klientas: Laša čiaupas virtuvėje\nAI: Koks adresas\?/);
});

test("a call without a saved job still reaches ops", () => {
  const result = parseCallResult({
    caller: "not a number <b>",
    seconds: -3,
    job: { address: "x" },
  });
  assert.deepEqual(result, {
    caller: null,
    seconds: 0,
    job: null,
    actions: [],
    transcript: [],
    problem: null,
    test: null,
    failed: false,
  });
  assert.match(callSummary(result!), /Užsakymas neužrašytas/);
  assert.equal(parseCallResult("nope"), null);
});

test("a failure on our side is flagged in the note", () => {
  const result = parseCallResult({
    caller: "+37061234567",
    seconds: 4,
    problem: "Gemini neatsakė",
  });
  assert.match(callSummary(result!), /⚠️ Gemini neatsakė/);
});

test("the caller's form starts with what was written down, and the text fits one SMS", () => {
  const values = callDraftValues(
    {
      problem: "Bėga klozetas",
      address: "Perkūnkiemis",
      when: "rytoj",
      name: "Jonas",
      note: null,
      language: null,
    },
    "+37061234567",
  );
  assert.equal(values.description, "Bėga klozetas\nLaikas: rytoj");
  assert.equal(values.phone, "+37061234567");
  const text = callFollowUpText(
    "https://atvaziuoja.lt/uzklausa?draft=abcdefgh12345678",
  );
  assert.ok(text.length <= 160, String(text.length));
  assert.match(text, /atvaziuoja\.lt\/uzklausa\?draft=abcdefgh12345678$/);
  assert.ok(/^[\x20-\x7e]+$/.test(text));
});

test("the after-call text follows the language the caller spoke", () => {
  const spoke = (language: unknown) =>
    parseCallResult({
      caller: "+37061234567",
      seconds: 30,
      job: { problem: "x", language },
    })!.job!.language;
  assert.equal(spoke("ru"), "ru");
  assert.equal(spoke("en"), "en");
  assert.equal(spoke("de"), null);
  const link = "https://atvaziuoja.lt/en/uzklausa?draft=abcdefgh12345678";
  const english = callFollowUpText(link, "en");
  assert.match(english, /thank you for calling/);
  assert.ok(english.length <= 160 && /^[\x20-\x7e]+$/.test(english));
  assert.match(callFollowUpText(link, "ru"), /спасибо за звонок/);
  assert.match(callFollowUpText(link, null), /aciu uz skambuti/);
});

test("the ops note says whether the caller got the link", () => {
  const result = parseCallResult({
    caller: "+37061234567",
    seconds: 40,
    job: { problem: "Bėga klozetas" },
  });
  assert.match(callSummary(result!, "sent"), /išsiųsta SMS su nuoroda/);
  assert.match(callSummary(result!, "not-sent"), /NEIŠSIŲSTA/);
});

test("what the assistant did in the call is kept and shown to ops", () => {
  const result = parseCallResult({
    caller: "+37061234567",
    seconds: 50,
    actions: [
      { kind: "perduota: atšaukimas", text: "Nori atšaukti rytojaus vizitą" },
      { nope: 1 },
    ],
  });
  assert.equal(result!.actions.length, 1);
  const note = callSummary(result!);
  assert.match(note, /➡️ perduota: atšaukimas: Nori atšaukti/);
  assert.match(note, /Naujas užsakymas neužrašytas\./);
});

test("a practice call is marked, and only for a known role", () => {
  const practice = (test: unknown) =>
    parseCallResult({ caller: "+37060000000", seconds: 20, test })!.test;
  assert.equal(practice("fixer"), "fixer");
  assert.equal(practice("admin"), null);
  assert.equal(practice(true), null);
  assert.equal(practice(undefined), null);
});

test("a call the assistant could not take tells ops and texts the caller one plain SMS", () => {
  const result = parseCallResult({
    caller: "+37061234567",
    seconds: 14,
    failed: true,
    problem: "AI asistentas neprabilo per 12 s",
  });
  assert.equal(result!.failed, true);
  assert.match(callSummary(result!, "sent"), /NEGALĖJO atsiliepti/);
  assert.match(callSummary(result!, "sent"), /gavo SMS/);
  assert.match(callSummary(result!, "not-sent"), /NEIŠSIŲSTA/);
  const text = callSorryText("https://atvaziuoja.lt/uzklausa");
  assert.ok(text.length <= 160, String(text.length));
  assert.ok(/^[\x20-\x7e]+$/.test(text));
  assert.match(text, /atvaziuoja\.lt\/uzklausa$/);
});
