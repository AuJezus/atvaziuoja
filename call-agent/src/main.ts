import { ServerOptions, beta, cli, defineAgent, tool, voice } from '@livekit/agents';
import * as google from '@livekit/agents-plugin-google';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { type SavedJob, callerNumber, sendReport, transcriptOf } from './report.ts';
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
        transcript: transcriptOf(session.history.items),
        problem,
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
