import { ServerOptions, cli, defineAgent, tool, voice } from '@livekit/agents';
import * as google from '@livekit/agents-plugin-google';
import dotenv from 'dotenv';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  type CallAction,
  type SavedJob,
  askSite,
  callerNumber,
  sendReport,
  testModelOf,
  testRoleOf,
  transcriptOf,
} from './report.ts';
import {
  ANSWER_NUDGE_INSTRUCTIONS,
  CALL_INSTRUCTIONS,
  GREETING_INSTRUCTIONS,
  STILL_THERE_INSTRUCTIONS,
  WRAP_UP_INSTRUCTIONS,
  DONE,
  GOODBYE,
  LINK_PROMISE,
  NO_ANSWER_INSTRUCTIONS,
  SAVE_PROMISE,
  YES,
  languageOf,
} from './script.ts';

// Local runs read LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET,
// GOOGLE_API_KEY, SITE_URL and AI_CALL_SECRET from .env.local; on LiveKit
// Cloud they are the agent's secrets.
dotenv.config({ path: '.env.local' });

/** The assistant is nudged to finish here and the line is cut soon after. */
const WRAP_UP_MS = 4 * 60_000;
const HARD_STOP_MS = 5 * 60_000;
/** The caller finished a sentence and the assistant has not started to answer. */
const ANSWER_WAIT_MS = 10_000;
/** Quiet for this long after a saved order and its closing: hang up. */
const AFTER_CLOSING_MS = 12_000;
/** Nobody has said anything for this long. */
const SILENCE_MS = 20_000;
/** A greeting that has not started by now is treated as a failed call. */
const GREETING_WAIT_MS = 12_000;
/** Both sides said goodbye and the line is quiet for this long: hang up. */
const AFTER_GOODBYE_MS = 6_000;
/** No single answer lasts this long: a "speaking" state older than this is stuck. */
const STUCK_STATE_MS = 40_000;
/** "We cannot answer right now, you will get a text", recorded in Lithuanian. */
const SORRY_AUDIO = fileURLToPath(new URL('../assets/sorry-lt.wav', import.meta.url));

/** What a lookup returned, for the log: role and counts only, no personal data. */
function lookupSummary(found: Record<string, unknown> | null) {
  if (!found) return 'no answer';
  const count = (key: string) => (Array.isArray(found[key]) ? (found[key] as unknown[]).length : 0);
  return `role=${String(found.role)} orders=${count('orders')} jobs=${count('jobs')}`;
}

function errorText(error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/\s+/g, ' ').slice(0, 200);
}

export default defineAgent({
  entry: async (ctx) => {
    const started = Date.now();
    let job: SavedJob | null = null;
    let caller: string | null = null;
    let problem: string | null = null;
    const actions: CallAction[] = [];
    const passed = new Set<string>();
    let lookedUp = false;
    let timeChangeRefused = false;
    let lastCallerText = '';
    let callerSaidBye: number | null = null;
    let yesChecked = false;
    let byeChecked = false;
    let endWarned = false;
    let lookup: Promise<Record<string, unknown> | null> | null = null;
    let lookupAt = 0;
    let lookupRole: string | null = null;
    let sentToLink = false;
    /** When the assistant last began to speak, and when the caller last finished a sentence. */
    let lastSpeechStart = 0;
    let lastCallerWords = 0;
    const startLookup = () => {
      lookupAt = Date.now();
      lookup = askSite('context', { caller, test });
    };
    /** When the confirmed order was saved: after it only the closing is left. */
    let savedAt: number | null = null;
    let ending = false;

    // A practice call by our own test caller: the site answers with made-up
    // orders and sends nothing.
    const test = testRoleOf(ctx.job.metadata);

    const session = new voice.AgentSession({
      // Gemini Live hears and speaks directly: no separate speech-to-text or voice.
      llm: new google.realtime.RealtimeModel({
        model: testModelOf(ctx.job.metadata) || process.env.GEMINI_LIVE_MODEL || 'gemini-4-live',
        voice: process.env.GEMINI_LIVE_VOICE || 'Kore',
        language: 'lt-LT',
      }),
    });

    // Hanging up: let the last words finish, then close the room, which
    // disconnects the phone caller too and sends the report.
    const hangUpSoon = async (saidGoodbye: boolean) => {
      const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const waitUntil = Date.now() + 20_000;
      // The state drops out of "speaking" for a moment around a tool call, so
      // the line closes only after a steady quiet spell, never mid-sentence.
      await pause(saidGoodbye ? 300 : 2500);
      let quietSince = Date.now();
      while (Date.now() < waitUntil && Date.now() - quietSince < 1500) {
        if (session.agentState === 'speaking') quietSince = Date.now();
        await pause(150);
      }
      await ctx.deleteRoom().catch(() => {});
    };

    const agent = voice.Agent.create({
      instructions: CALL_INSTRUCTIONS,
      tools: [
        tool({
          name: 'save_job',
          description:
            'Save what the caller needs once they confirmed the details. Call it once per call, or again if the caller corrects something.',
          parameters: z.object({
            problem: z
              .string()
              .describe("What is broken or what work is needed, as the caller described it, in the caller's language, written in that language's own alphabet (Russian in Cyrillic, never in Latin letters), in plain standard words. Do not guess the cause or the part: if they said the toilet runs, write that, not the cistern."),
            address: z.string().optional().describe('Street, house number and flat number in Vilnius; only a district when the caller would not give the address'),
            when: z.string().optional().describe('When a visit would suit the caller'),
            name: z.string().optional().describe("Caller's name, written as in the caller's language (a Russian name in Cyrillic)"),
            caller_confirmed: z
              .boolean()
              .describe(
                'True only after you read the problem, address and time back to the caller in one sentence and they said it is right (or corrected it).',
              ),
            language: z
              .string()
              .optional()
              .describe('The language the caller spoke: lt, en or ru. For any other language use en.'),
            note: z
              .string()
              .optional()
              .describe('Anything else to pass on, or the message if this is not a repair job'),
          }),
          execute: async ({ caller_confirmed, language, ...rest }) => {
            // Any other language gets the English text; an unknown code must
            // never cost the caller their order.
            const code = language?.trim().toLowerCase().slice(0, 2);
            const lang: 'lt' | 'ru' | 'en' | undefined = code === 'lt' || code === 'ru' ? code : code ? 'en' : undefined;
            const saved = { ...rest, language: lang };
            // Kept from the first attempt on, so an order is never lost when
            // the assistant forgets to come back after the read-back.
            const first = !job;
            job = saved;
            // "Confirmed" while the caller's last words hold no yes: the
            // read-back was skipped or not answered yet, so it is asked once.
            if (caller_confirmed && !yesChecked && !YES.test(lastCallerText)) {
              yesChecked = true;
              console.log('[save_job] draft: no yes heard');
              return 'Kept as a draft, NOT confirmed: the caller has not said yes to a read-back. Repeat the problem, the address and the time in one short sentence and ask whether it is right. Call save_job again with caller_confirmed true after they answer.';
            }
            console.log('[save_job]', caller_confirmed ? 'confirmed' : first ? 'draft' : 'updated');
            if (caller_confirmed) savedAt = Date.now();
            if (!caller_confirmed && first) {
              return 'Kept as a draft. Now repeat the problem (in the caller\'s own words), the address and the time to the caller in one short sentence and ask whether it is right. Then call save_job again with caller_confirmed true and any corrections.';
            }
            return 'Saved. Now say ONE short closing, once, in the language the caller speaks (not Lithuanian unless they speak it): they will get an SMS to this number with a link to check the order and send it. Do not promise a visit time, a fixer or a price. Say it in the language the caller speaks, then say goodbye. Call end_call only after you have finished speaking the closing. Never say the closing a second time, in any language.';
          },
        }),
        tool({
          name: 'who_is_calling',
          description:
            "Look up the caller by the number they are calling from. Returns whether they are a customer with orders, a fixer with jobs, a fixer we invited, or unknown, and only their own orders or jobs. Call it as soon as the caller asks about an existing order, a visit time, a job, or says they are a fixer. Never ask the caller for an order code or a phone number to look things up: only this lookup counts.",
          parameters: z.object({}),
          execute: async () => {
            lookedUp = true;
            // Asked for when the call began, so the answer is there at once;
            // asked again when the caller wants a re-check.
            if (!lookup || Date.now() - lookupAt > 20_000) startLookup();
            const found = await lookup;
            console.log('[lookup]', lookupSummary(found));
            lookupRole = found ? String(found.role) : null;
            if (!found) return 'The lookup is not working right now. Say so, do not say that nothing was found, and offer to pass a message on.';
            return `LOOKUP RESULT for the calling number. This is the only truth about this caller; if you said anything different before it arrived, correct yourself now. Keep speaking the language the caller speaks (English to an English speaker, Russian to a Russian speaker), whatever language this data is in. ${JSON.stringify(found)}`;
          },
        }),
        tool({
          name: 'send_my_link',
          description:
            "Text the caller the link to their own order (status, asking for another visit time) or, for a fixer, to their own account with their jobs. The text goes only to the number already on that order or account. Use it when a customer wants another time or wants to check or change their order, and when a fixer wants to see or manage their jobs. code is the order code from who_is_calling when the caller has several.",
          parameters: z.object({
            code: z.string().optional().describe('Order code from who_is_calling, e.g. ATV-AB12CD34'),
          }),
          execute: async ({ code }) => {
            const done = await askSite('action', { caller, test, kind: 'link', code: code ?? null });
            sentToLink = true;
            console.log('[send_my_link]', done?.ok ? 'sent' : (done?.reason ?? 'failed'));
            if (done?.ok) {
              actions.push({ kind: 'nuoroda išsiųsta SMS', text: code ?? '' });
              return 'Sent. Tell the caller, in the language they speak, that the link is on its way by SMS to the number on the order. Nothing is changed yet: they pick the new time in the link and the other side has to agree, so do not say the time is changed or set.';
            }
            return done?.reason === 'nothing-found'
              ? 'This number has no order or account. Do not send anything; offer to take a new order or pass a message on.'
              : 'The text could not be sent. Say so and pass the request on with pass_to_team.';
          },
        }),
        tool({
          name: 'pass_to_team',
          description:
            'Hand something to the Atvažiuoja.lt team that you must not settle yourself: a cancellation, a complaint, anything about money or payment, a fixer who cannot come or is running late, or anything you are not sure about. The team gets it at once.',
          parameters: z.object({
            topic: z
              .string()
              .describe('Short topic in Lithuanian, e.g. atšaukimas, skundas, mokėjimas, laiko keitimas, klausimas'),
            text: z
              .string()
              .describe('What exactly the caller asked for, in their words, with the order code if known'),
            caller_confirmed: z
              .boolean()
              .describe(
                'True only after you repeated the request back to the caller in one sentence (which job, which day and hour, how late) and they said it is right or corrected it.',
              ),
          }),
          execute: async ({ topic, text, caller_confirmed }) => {
            if (passed.has(text)) return 'Already passed on. Do not pass it again.';
            // A fixer moves his own job through the job link, where the
            // customer is asked to agree; the team is not the way.
            // Only a pure time change; a delay or a no-show always goes through.
            if (lookupRole === 'fixer' && !timeChangeRefused && /perkel|kit[aąu] (laik|dien)|pakeisti laik/i.test(text) && !/vėl|negal\S* atvykti|neatvyk/i.test(text)) {
              timeChangeRefused = true;
              return 'Not passed on. A fixer changes the time of his job himself: call send_my_link with that job code (again, if the link was sent earlier) and tell him the SMS link lets him pick the new day and hour, and that the customer has to agree; until then the old time stands. If he also said he is late or cannot come, pass only that part with pass_to_team, without the time change.';
            }
            // Sent at once even when not read back yet, so "passed on" is
            // never said about a message that did not go; a correction after
            // the read-back goes out as a second message.
            passed.add(text);
            const label = caller_confirmed ? topic : `${topic} (nepatikslinta)`;
            actions.push({ kind: `perduota: ${label}`, text });
            const done = await askSite('action', { caller, test, kind: 'pass', topic: label, text });
            console.log('[pass_to_team]', done?.ok ? 'passed' : 'noted only', caller_confirmed ? '' : 'unconfirmed');
            if (!caller_confirmed) {
              return 'Passed on as the caller said it. Now repeat it back in one short sentence and ask whether it is right. Only if the caller corrects something, call pass_to_team again with the corrected text and caller_confirmed true.';
            }
            return done?.ok
              ? 'Passed on. Tell the caller the team got it and will answer by SMS.'
              : 'Noted for the team. Tell the caller it will be passed on and answered by SMS.';
          },
        }),
        // Hangs up for the phone caller too, by closing the room.
        tool({
          name: 'end_call',
          description:
            'Ends the call and hangs up. Call it only after the caller is done, everything they asked for has been saved with save_job or passed on with pass_to_team, and you have spoken the closing. Once called, nothing more can be said.',
          parameters: z.object({}),
          execute: async () => {
            // A call that sounded like an order but saved nothing: one chance
            // to save it before the line is closed.
            const nothingDone = !job && !lookedUp && actions.length === 0;
            if (nothingDone && !endWarned && Date.now() - started > 45_000) {
              endWarned = true;
              console.log('[end_call] refused once: nothing saved');
              return 'NOT ended: nothing has been saved in this call. If the caller described a repair or left a message, call save_job now with what they told you (caller_confirmed true if they agreed to your read-back), and only then end_call. If the caller only asked questions and left nothing, call end_call again at once and say nothing at all.';
            }
            // The caller is still in the middle of something: ask before leaving.
            const callerDone = callerSaidBye || savedAt || DONE.test(lastCallerText) || Date.now() - lastCallerWords > 15_000;
            if (!callerDone && !byeChecked) {
              byeChecked = true;
              console.log('[end_call] refused once: caller not done');
              return 'NOT ended: the caller has not said goodbye or thanks. Ask in one short sentence whether they need anything else, and call end_call only after they say no or goodbye.';
            }
            // Already said something after the caller's last words: that was
            // the goodbye, so nothing more may be spoken.
            const saidGoodbye = lastSpeechStart > lastCallerWords || session.agentState === 'speaking' || Date.now() - lastSpeechStart < 4000;
            if (!ending) {
              ending = true;
              void hangUpSoon(saidGoodbye);
            }
            return saidGoodbye
              ? 'The call is ending. Do not say anything more.'
              : 'The call is ending. Say one short goodbye in the language the caller speaks, nothing else.';
          },
        }),
      ],
    });

    // When the assistant cannot talk (Gemini is down or its daily limit is
    // used up), the caller must not sit in silence: they hear a recorded
    // message, the line is closed, and the site texts them the order form.
    const player = new voice.BackgroundAudioPlayer();
    let spoke = false;
    let gaveUp = false;
    const giveUp = async (why: string) => {
      if (gaveUp) return;
      gaveUp = true;
      problem = why;
      console.error('[call given up]', why);
      try {
        if (existsSync(SORRY_AUDIO)) {
          await Promise.race([
            player.play(SORRY_AUDIO).waitForPlayout(),
            new Promise((resolve) => setTimeout(resolve, 20_000)),
          ]);
        }
      } catch (error) {
        console.error('[sorry message failed]', error);
      }
      await ctx.deleteRoom().catch(() => {});
    };

    // A caller who has spoken and gets no answer, or a line where nobody
    // speaks at all, must not be left hanging until the time limit.
    let lastHeard = Date.now();
    let waitingSince: number | null = null;
    let nudges = 0;
    let checks = 0;
    // Gemini may deliver the final text of a caller's sentence only after the
    // assistant has already answered it, so a sentence counts as unanswered
    // only when the assistant has not started speaking since it began.
    let turnBegan: number | null = null;
    let stateSince = Date.now();
    // Times the assistant began to speak since the caller last said a word.
    let unanswered = 0;
    let lastHeardAnswer = 0;
    session.on(voice.AgentSessionEventTypes.AgentStateChanged, (event) => {
      lastHeard = Date.now();
      // An answer cut off as it began (a noise taken for speech) is no
      // answer: the caller's sentence is owed one again.
      if (event.oldState === 'speaking' && event.newState === 'listening' && Date.now() - stateSince < 1200 && lastCallerWords > lastHeardAnswer) {
        waitingSince = Date.now();
      } else if (event.oldState === 'speaking') {
        lastHeardAnswer = Date.now();
      }
      stateSince = Date.now();
      if (event.newState === 'speaking') {
        unanswered += 1;
        lastSpeechStart = Date.now();
        spoke = true;
        waitingSince = null;
        nudges = 0;
      }
    });
    session.on(voice.AgentSessionEventTypes.UserInputTranscribed, (event) => {
      lastHeard = Date.now();
      checks = 0;
      if (event.transcript.trim()) {
        lastCallerText = event.transcript;
        // A real word, not a cough or a "mhm" taken for speech.
        if (/\p{L}*[aeiouyąęėįųūаеёиоуыэюя]\p{L}*/iu.test(event.transcript) && /\p{L}{3,}/u.test(event.transcript)) unanswered = 0;
      }
      const now = Date.now();
      turnBegan ??= now;
      // Still talking: the wait starts over with every new piece of text.
      if (waitingSince) waitingSince = now;
      if (event.isFinal) {
        if (event.transcript.trim()) {
          lastCallerWords = now;
          if (GOODBYE.test(event.transcript)) callerSaidBye ??= now;
          // Only a real new sentence takes a goodbye back, not a "thanks".
          else if (event.transcript.trim().split(/\s+/).length > 3) callerSaidBye = null;
        }
        const answered = lastSpeechStart >= turnBegan;
        turnBegan = null;
        waitingSince = event.transcript.trim() && !answered ? now : null;
      }
    });
    // A link that is announced must really go out: the assistant is sent
    // back to the tool when it only talked about it.
    let linkReminded = false;
    let saveReminded = false;
    let languageReminders = 0;
    let lastSaid = '';
    session.on(voice.AgentSessionEventTypes.ConversationItemAdded, (event) => {
      const item = event.item as { role?: string; textContent?: string };
      if (item.role !== 'assistant' || ending) return;
      const said = item.textContent ?? '';
      lastSaid = said;
      // Russian said to a caller whose words are Lithuanian (with slang mixed in).
      if (languageReminders < 2 && languageOf(said) === 'ru' && /[ąčęėįšųūž]/i.test(lastCallerText) && !/[а-яё]/i.test(lastCallerText)) {
        languageReminders += 1;
        console.log('[wrong language] reminding the assistant lt');
        session.generateReply({
          instructions: 'Ką tik kalbėjai rusiškai, bet skambinantysis kalba lietuviškai (tik įterpia rusiškų žodžių). Trumpai pakartok tą patį lietuviškai ir toliau kalbėk tik lietuviškai.',
        });
        return;
      }
      // Lithuanian said to a caller who speaks English or Russian.
      const theirs = languageOf(lastCallerText);
      if (languageReminders < 2 && (theirs === 'en' || theirs === 'ru') && languageOf(said) === 'lt') {
        languageReminders += 1;
        console.log('[wrong language] reminding the assistant', theirs);
        session.generateReply({
          instructions: `You just spoke Lithuanian, but the caller speaks ${theirs === 'en' ? 'English' : 'Russian'}. Say the same thing again in ${theirs === 'en' ? 'English' : 'Russian'}, shortly, and stay in that language until the call ends.`,
        });
        return;
      }
      if (!job && !saveReminded && lookupRole !== 'customer' && lookupRole !== 'fixer' && SAVE_PROMISE.test(said)) {
        saveReminded = true;
        setTimeout(() => {
          if (job || ending) return;
          console.log('[order announced, not saved] reminding the assistant');
          session.generateReply({
            instructions:
              'You told the caller the order is registered or that an SMS is coming, but you did not call save_job, so nothing is saved. Call save_job now with what the caller confirmed, and say nothing until it answers.',
          });
        }, 2500);
        return;
      }
      if (linkReminded || sentToLink || savedAt) return;
      if (!LINK_PROMISE.test(said)) return;
      linkReminded = true;
      setTimeout(() => {
        if (sentToLink || ending) return;
        console.log('[link promised, not sent] reminding the assistant');
        session.generateReply({
          instructions:
            'You told the caller a link is being sent, but you did not call send_my_link, so nothing was sent. Call send_my_link now, with the order code if the caller has several, and say nothing until it answers.',
        });
      }, 2500);
    });
    const watchdog = setInterval(() => {
      if (gaveUp || ending || !spoke) return;
      const now = Date.now();
      // A state that never changes is a stuck one; it must not switch the
      // watchdog off for the rest of the call.
      const state = now - stateSince > STUCK_STATE_MS ? 'listening' : session.agentState;
      const quiet = state !== 'speaking' && state !== 'thinking';
      // The assistant keeps talking to a line where nobody says a word.
      if (unanswered >= 5 && quiet && !savedAt) {
        ending = true;
        problem ??= 'Skambinantysis nieko nesakė: skambutis baigtas';
        console.log('[auto close] nobody answers');
        session.generateReply({ instructions: NO_ANSWER_INSTRUCTIONS });
        return void hangUpSoon(false);
      }
      // A long sentence brings no text until it ends; the caller is not silent.
      if (session.userState === 'speaking') lastHeard = now;
      // The order is saved, the closing is said and nobody speaks: the call
      // is over even when the assistant forgets to hang up.
      if (savedAt && now - savedAt > 8_000 && quiet && now - lastHeard > AFTER_CLOSING_MS) {
        ending = true;
        console.log('[auto close] after the closing');
        return void ctx.deleteRoom();
      }
      // The caller said goodbye, the assistant answered it and nobody speaks.
      // Not while a question or an unconfirmed order hangs in the air.
      const open = lastSaid.trim().endsWith('?') || (job && !savedAt);
      if (callerSaidBye && lastSpeechStart > callerSaidBye && quiet && !open && now - lastHeard > AFTER_GOODBYE_MS) {
        ending = true;
        console.log('[auto close] after the goodbye');
        return void ctx.deleteRoom();
      }
      // While the assistant talks, nothing is owed: a caller's sentence whose
      // text arrives late must not count as unanswered once the answer ends.
      if (state === 'speaking') {
        lastHeard = now;
        waitingSince = null;
        return;
      }
      if (state === 'thinking') {
        lastHeard = now;
        if (waitingSince) waitingSince = now;
        return;
      }
      if (waitingSince && now - waitingSince > ANSWER_WAIT_MS) {
        if (nudges >= 2) return void giveUp('AI asistentas nutilo pokalbio viduryje');
        nudges += 1;
        waitingSince = now;
        console.error('[call stalled] nudging the assistant', nudges);
        session.generateReply({ instructions: ANSWER_NUDGE_INSTRUCTIONS });
      } else if (now - lastHeard > SILENCE_MS) {
        if (checks >= 2) {
          problem ??= 'Linijoje tyla: skambutis baigtas';
          return void ctx.deleteRoom();
        }
        checks += 1;
        lastHeard = now;
        session.generateReply({ instructions: STILL_THERE_INSTRUCTIONS });
      }
    }, 1000);
    session.on(voice.AgentSessionEventTypes.Error, (event) => {
      const failure = event.error as { error?: unknown; recoverable?: boolean };
      const text = errorText(failure.error ?? event.error);
      problem = `Klaida pokalbio metu: ${text}`;
      // A failure the session cannot get over means nobody is going to
      // answer this caller; a passing one is caught by the greeting check.
      if (failure.recoverable === false) {
        void giveUp(`AI asistentas negalėjo kalbėti: ${text}`);
      }
    });

    // Whatever ends the call (caller hangs up, goodbye, failure), ops hear of it.
    ctx.addShutdownCallback(async () => {
      await sendReport({
        caller,
        seconds: Math.round((Date.now() - started) / 1000),
        job,
        actions,
        transcript: transcriptOf(session.history.items),
        problem,
        test,
        failed: gaveUp,
      });
    });

    let startError: unknown = null;
    try {
      await session.start({ agent, room: ctx.room });
    } catch (error) {
      startError = error;
    }
    await ctx.connect();
    await player
      .start({ room: ctx.room })
      .catch((error) => console.error('[sorry message player failed]', error));

    const participant = await ctx.waitForParticipant();
    caller = callerNumber(participant.attributes);
    // Who is calling is usually asked seconds into the call: have it ready.
    startLookup();

    if (startError) {
      await giveUp(`AI asistentas nepasileido: ${errorText(startError)}`);
      return;
    }

    session.generateReply({ instructions: GREETING_INSTRUCTIONS });
    // No greeting within a few seconds is silence to the caller.
    const greetingCheck = setTimeout(() => {
      if (!spoke) void giveUp(`AI asistentas neprabilo per ${GREETING_WAIT_MS / 1000} s`);
    }, GREETING_WAIT_MS);

    const wrapUp = setTimeout(() => {
      session.generateReply({ instructions: WRAP_UP_INSTRUCTIONS });
    }, WRAP_UP_MS);
    const hardStop = setTimeout(() => void ctx.deleteRoom(), HARD_STOP_MS);
    session.on(voice.AgentSessionEventTypes.Close, () => {
      clearTimeout(wrapUp);
      clearTimeout(hardStop);
      clearTimeout(greetingCheck);
      clearInterval(watchdog);
    });
  },
});

cli.runApp(
  new ServerOptions({
    agent: fileURLToPath(import.meta.url),
    // Phone calls are routed to the agent by this name (SIP dispatch rule).
    agentName: 'atvaziuoja-calls',
  }),
);
