import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CallReport, askSite, callerNumber, sendReport, transcriptOf } from './report.ts';
import { testRoleOf as roleOf } from './report.ts';
import { SCENARIOS } from './test-scenarios.ts';

const report: CallReport = {
  caller: '+37061234567',
  seconds: 90,
  job: { problem: 'Laša čiaupas' },
  actions: [],
  transcript: [],
  problem: null,
};

test('the caller number is read from the SIP attributes', () => {
  assert.equal(callerNumber({ 'sip.phoneNumber': '+370 612 34567' }), '+37061234567');
  assert.equal(callerNumber({ 'sip.phoneNumber': 'anonymous' }), null);
  assert.equal(callerNumber(undefined), null);
});

test('the transcript keeps only what was said', () => {
  assert.deepEqual(
    transcriptOf([
      { type: 'message', role: 'assistant', textContent: ' Laba diena ' },
      { type: 'function_call' },
      { type: 'message', role: 'user', textContent: 'Laša čiaupas' },
      { type: 'message', role: 'user', textContent: '' },
      { type: 'message', role: 'system', textContent: 'hidden' },
    ]),
    [
      { who: 'ai', text: 'Laba diena' },
      { who: 'caller', text: 'Laša čiaupas' },
    ],
  );
});

test('the report goes to the site with the shared secret', async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const ok = await sendReport(
    report,
    { SITE_URL: 'https://atvaziuoja.lt/', AI_CALL_SECRET: 's3cret' },
    async (url, init) => {
      calls.push({ url, init });
      return { ok: true, status: 200 };
    },
  );
  assert.ok(ok);
  assert.equal(calls[0]?.url, 'https://atvaziuoja.lt/api/calls/result');
  assert.equal((calls[0]?.init.headers as Record<string, string>).Authorization, 'Bearer s3cret');
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), report);
});

test('a server error is retried once, a refusal is not, and nothing throws', async () => {
  let tries = 0;
  const env = { SITE_URL: 'https://atvaziuoja.lt', AI_CALL_SECRET: 's' };
  assert.equal(await sendReport(report, env, async () => (tries++, { ok: false, status: 502 })), false);
  assert.equal(tries, 2);
  tries = 0;
  assert.equal(await sendReport(report, env, async () => (tries++, { ok: false, status: 401 })), false);
  assert.equal(tries, 1);
  assert.equal(
    await sendReport(report, env, async () => {
      throw new Error('offline');
    }),
    false,
  );
  assert.equal(await sendReport(report, {}), false);
});

test('the site is asked with the shared secret and an unreachable site gives null', async () => {
  const env = { SITE_URL: 'https://atvaziuoja.lt', AI_CALL_SECRET: 's' };
  let seen = '';
  const answer = await askSite('context', { caller: '+37061234567' }, env, (async (url: string) => {
    seen = url;
    return { ok: true, json: async () => ({ role: 'unknown' }) };
  }) as unknown as typeof fetch);
  assert.equal(seen, 'https://atvaziuoja.lt/api/calls/context');
  assert.deepEqual(answer, { role: 'unknown' });
  assert.equal(
    await askSite('action', {}, env, (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch),
    null,
  );
  assert.equal(await askSite('context', {}, {}), null);
});

test('only our own dispatch metadata turns a call into a practice call', () => {
  assert.equal(roleOf('{"test":"customer"}'), 'customer');
  assert.equal(roleOf('{"test":"admin"}'), null);
  assert.equal(roleOf('not json'), null);
  assert.equal(roleOf(''), null);
  assert.equal(roleOf(undefined), null);
  for (const scenario of Object.values(SCENARIOS)) {
    assert.ok(roleOf(JSON.stringify({ test: scenario.role })));
  }
});

test('a goodbye is recognised in three languages and not inside other words', async () => {
  const { GOODBYE } = await import('./script.ts');
  for (const bye of ['Ačiū, viso gero.', 'Gerai, iki!', 'Спасибо, до свидания', 'Thanks, bye']) {
    assert.ok(GOODBYE.test(bye), bye);
  }
  for (const other of ['Tikiu, kad pavyks', 'Reikia sutaisyti čiaupą', 'Покажите заказ']) {
    assert.ok(!GOODBYE.test(other), other);
  }
});

test('a yes and a thanks are recognised, ordinary sentences are not', async () => {
  const { YES, DONE } = await import('./script.ts');
  for (const yes of ['Taip, viskas teisingai.', 'Да, всё верно', 'Yes, correct', 'Jo jo']) assert.ok(YES.test(yes), yes);
  for (const no of ['Butas antras, geriausia ryte', 'Ne, 215A', 'Joniškio gatvė']) assert.ok(!YES.test(no), no);
  assert.ok(DONE.test('Ne, ačiū, tiek'));
  assert.ok(!DONE.test('Nėra ko čia tikrinti'));
});

test('a promised link is noticed in three languages', async () => {
  const { LINK_PROMISE } = await import('./script.ts');
  for (const said of ['Siunčiu jums nuorodą, kurioje galėsite pasirinkti laiką.', "I'll send you a link now.", 'Отправляю вам ссылку.']) {
    assert.ok(LINK_PROMISE.test(said), said);
  }
  assert.ok(!LINK_PROMISE.test('Adresą rasite nuorodoje, kurią gavote.'));
});

test('the language of a sentence is guessed well enough to catch a wrong one', async () => {
  const { languageOf } = await import('./script.ts');
  assert.equal(languageOf("Yes, that's correct. Looking forward to hearing from you."), 'en');
  assert.equal(languageOf("It's Kalvarijų gatvė 98, flat 7, and my name is Mark."), 'en');
  assert.equal(languageOf('Да, всё верно. Спасибо.'), 'ru');
  assert.equal(languageOf('Norėtumėte, kad meistras pakabintų televizorių, ar teisingai?'), 'lt');
  assert.equal(languageOf('Kalvarijų gatvė 98'), null);
});
