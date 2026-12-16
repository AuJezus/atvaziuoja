import assert from "node:assert/strict";
import { test } from "node:test";
import { callSummary, isCallAgent, parseCallResult } from "./ai-calls";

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
    job: { problem: " Laša čiaupas ", address: "Žirmūnų g. 1", when: "rytoj", name: "Ona" },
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
  const result = parseCallResult({ caller: "not a number <b>", seconds: -3, job: { address: "x" } });
  assert.deepEqual(result, { caller: null, seconds: 0, job: null, transcript: [], problem: null });
  assert.match(callSummary(result!), /Užsakymas neužrašytas/);
  assert.equal(parseCallResult("nope"), null);
});

test("a failure on our side is flagged in the note", () => {
  const result = parseCallResult({ caller: "+37061234567", seconds: 4, problem: "Gemini neatsakė" });
  assert.match(callSummary(result!), /⚠️ Gemini neatsakė/);
});
