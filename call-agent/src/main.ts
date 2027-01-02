import { ServerOptions, beta, cli, defineAgent, tool, voice } from '@livekit/agents';
import * as google from '@livekit/agents-plugin-google';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  type CallAction,
  type SavedJob,
  askSite,
  callerNumber,
  sendReport,
  testRoleOf,
  transcriptOf,
} from './report.ts';
import { CALL_INSTRUCTIONS, GREETING_INSTRUCTIONS, WRAP_UP_INSTRUCTIONS } from './script.ts';

// Local runs read LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET,
// GOOGLE_API_KEY, SITE_URL and AI_CALL_SECRET from .env.local; on LiveKit
// Cloud they are the agent's secrets.
dotenv.config({ path: '.env.local' });

/** The assistant is nudged to finish here and the line is cut soon after. */
const WRAP_UP_MS = 4 * 60_000;
const HARD_STOP_MS = 5 * 60_000;

export default defineAgent({
  entry: async (ctx) => {
    const started = Date.now();
    let job: SavedJob | null = null;
    let caller: string | null = null;
    let problem: string | null = null;
    const actions: CallAction[] = [];
    // A practice call by our own test caller: the site answers with made-up
    // orders and sends nothing.
    const test = testRoleOf(ctx.job.metadata);

    const session = new voice.AgentSession({
      // Gemini Live hears and speaks directly: no separate speech-to-text or voice.
      llm: new google.realtime.RealtimeModel({
        model: process.env.GEMINI_LIVE_MODEL || 'gemini-live-1',
        voice: process.env.GEMINI_LIVE_VOICE || 'Kore',
        language: 'lt-LT',
      }),
    });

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
              .describe("What is broken or what work is needed, in the caller's language"),
            address: z.string().optional().describe('Street, house number and flat number in Vilnius; only a district when the caller would not give the address'),
            when: z.string().optional().describe('When a visit would suit the caller'),
            name: z.string().optional().describe("Caller's name"),
            language: z
              .enum(['lt', 'en', 'ru'])
              .optional()
              .describe('The language the caller spoke: lt, en or ru. For any other language use en.'),
            note: z
              .string()
              .optional()
              .describe('Anything else to pass on, or the message if this is not a repair job'),
          }),
          execute: async (saved) => {
            job = saved;
            return 'Saved. Tell the caller they will get an SMS to this number, then say goodbye.';
          },
        }),
        tool({
          name: 'who_is_calling',
          description:
            "Look up the caller by the number they are calling from. Returns whether they are a customer with orders, a fixer with jobs, a fixer we invited, or unknown, and only their own orders or jobs. Call it as soon as the caller asks about an existing order, a visit time, a job, or says they are a fixer. Never ask the caller for an order code or a phone number to look things up: only this lookup counts.",
          parameters: z.object({}),
          execute: async () => {
            const found = await askSite('context', { caller, test });
            if (!found) return 'The lookup is not working right now. Offer to pass a message on.';
            return JSON.stringify(found);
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
            if (done?.ok) {
              actions.push({ kind: 'nuoroda išsiųsta SMS', text: code ?? '' });
              return 'Sent. Tell the caller the link is on its way by SMS to the number on the order.';
            }
            return done?.reason === 'nothing-found'
              ? 'This number has no order or account. Do not send anything; offer to take a new order or pass a message on.'
              : 'The text could not be sent. Say so and pass the request on with pass_to_team.';
          },
        }),
        tool({
          name: 'pass_to_team',
          description:
            'Hand something to the Atvažiuoja.lt team that you must not settle yourself: a cancellation, a complaint, anything about money or payment, a fixer who cannot come or wants another time, or anything you are not sure about. The team gets it at once.',
          parameters: z.object({
            topic: z
              .string()
              .describe('Short topic in Lithuanian, e.g. atšaukimas, skundas, mokėjimas, laiko keitimas, klausimas'),
            text: z
              .string()
              .describe('What exactly the caller asked for, in their words, with the order code if known'),
          }),
          execute: async ({ topic, text }) => {
            actions.push({ kind: `perduota: ${topic}`, text });
            const done = await askSite('action', { caller, test, kind: 'pass', topic, text });
            return done?.ok
              ? 'Passed on. Tell the caller the team got it and will answer by SMS.'
              : 'Noted for the team. Tell the caller it will be passed on and answered by SMS.';
          },
        }),
        // Hangs up for the phone caller too, by closing the room.
        beta.createEndCallTool({ deleteRoom: true }),
      ],
    });

    session.on(voice.AgentSessionEventTypes.Error, (event) => {
      problem = `Klaida pokalbio metu: ${String(event.error).slice(0, 200)}`;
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
      });
    });

    await session.start({ agent, room: ctx.room });
    await ctx.connect();

    const participant = await ctx.waitForParticipant();
    caller = callerNumber(participant.attributes);

    session.generateReply({ instructions: GREETING_INSTRUCTIONS });

    const wrapUp = setTimeout(() => {
      session.generateReply({ instructions: WRAP_UP_INSTRUCTIONS });
    }, WRAP_UP_MS);
    const hardStop = setTimeout(() => void ctx.deleteRoom(), HARD_STOP_MS);
    session.on(voice.AgentSessionEventTypes.Close, () => {
      clearTimeout(wrapUp);
      clearTimeout(hardStop);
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
