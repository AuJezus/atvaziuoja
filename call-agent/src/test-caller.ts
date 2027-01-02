import { initializeLogger, voice } from '@livekit/agents';
import * as google from '@livekit/agents-plugin-google';
import { ParticipantKind, Room, RoomEvent } from '@livekit/rtc-node';
import dotenv from 'dotenv';
import { transcriptOf } from './report.ts';
import { SCENARIOS } from './test-scenarios.ts';

/**
 * A practice caller: an AI that plays a customer or a fixer and talks to the
 * real assistant by voice inside a LiveKit room, with no phone line. See the
 * README ("Practice calls") for how a call is started.
 *
 *   node src/test-caller.ts list
 *   node src/test-caller.ts role <scenario>
 *   LIVEKIT_URL=... LIVEKIT_TOKEN=... node src/test-caller.ts call <scenario>
 */

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env.secrets' });

/** A practice call is cut here even if nobody says goodbye. */
const MAX_MS = 3.5 * 60_000;

const [command, id] = process.argv.slice(2);
const scenario = id ? SCENARIOS[id] : undefined;

if (command === 'list') {
  for (const [name, entry] of Object.entries(SCENARIOS)) {
    console.log(`${name}\t${entry.role}\t${entry.language}`);
  }
  process.exit(0);
}
if (!scenario || (command !== 'role' && command !== 'call')) {
  console.error('usage: test-caller.ts list | role <scenario> | call <scenario>');
  process.exit(2);
}
if (command === 'role') {
  console.log(scenario.role);
  process.exit(0);
}

const url = process.env.LIVEKIT_URL?.trim();
const token = process.env.LIVEKIT_TOKEN?.trim();
if (!url || !token || !process.env.GOOGLE_API_KEY) {
  console.error('LIVEKIT_URL, LIVEKIT_TOKEN and GOOGLE_API_KEY must be set');
  process.exit(2);
}

initializeLogger({ pretty: true, level: 'warn' });

const room = new Room();
const session = new voice.AgentSession({
  llm: new google.realtime.RealtimeModel({
    model: process.env.GEMINI_LIVE_MODEL || 'gemini-live-1',
    voice: 'Puck',
    language: scenario.language,
  }),
});

const caller = voice.Agent.create({
  instructions: `You are an ordinary person making a phone call to Atvažiuoja.lt, a home repair service in Vilnius. You are the CALLER, never the assistant: the other voice is the service's assistant. Speak only ${scenario.language}, in short natural spoken sentences, one thing at a time, like a real person on the phone. Wait for the assistant to greet you before you speak. Do not invent details beyond the ones below; if asked something else, say you do not know.

Who you are and what you want:
${scenario.persona}

When you have what you wanted or have clearly been refused, say a short goodbye and stop talking.`,
});

let finished = false;
async function finish(why: string) {
  if (finished) return;
  finished = true;
  console.log(`\n--- ${id}: ${why}. What the caller side heard and said ---`);
  for (const line of transcriptOf(session.history.items)) {
    // From the caller's side "user" is the assistant and "assistant" is us.
    console.log(`${line.who === 'ai' ? 'CALLER' : 'ASSISTANT'}: ${line.text}`);
  }
  console.log(`--- expected: ${scenario!.expect}`);
  await room.disconnect().catch(() => {});
  process.exit(0);
}

room.on(RoomEvent.Disconnected, () => void finish('the assistant ended the call'));
room.on(RoomEvent.ParticipantDisconnected, () => void finish('the assistant left'));
setTimeout(() => void finish('time limit reached'), MAX_MS);

// A real caller does not wait in a dead line: after a long silence they say
// "hello?" a few times and then hang up. Without this, a stalled assistant
// and the test caller just wait for each other until the time limit.
const SILENCE_MS = 15_000;
const started = Date.now();
let lastSound = Date.now();
let nudges = 0;
const heard = () => (lastSound = Date.now());
session.on(voice.AgentSessionEventTypes.ConversationItemAdded, (event) => {
  heard();
  const [line] = transcriptOf([event.item]);
  const at = Math.round((Date.now() - started) / 1000);
  if (line) console.log(`[+${at}s] ${line.who === 'ai' ? 'CALLER' : 'ASSISTANT'}: ${line.text}`);
});
session.on(voice.AgentSessionEventTypes.AgentStateChanged, heard);
session.on(voice.AgentSessionEventTypes.UserStateChanged, heard);
setInterval(() => {
  if (Date.now() - lastSound < SILENCE_MS) return;
  if (nudges >= 3) return void finish('the caller hung up after a long silence');
  nudges += 1;
  heard();
  console.log(`[+${Math.round((Date.now() - started) / 1000)}s] (silence, caller asks if anyone is there: ${nudges})`);
  session.generateReply({
    instructions:
      'The line has been silent for a long time. Ask briefly whether the assistant can still hear you, and repeat your last answer in one short sentence.',
  });
}, 1000);

// The assistant publishes live captions of the call: its own words, and the
// caller's words as it heard them. They show its last words before it hangs
// up, which the caller-side history above misses, and any mishearing.
room.registerTextStreamHandler('lk.transcription', (reader, { identity }) => {
  void reader.readAll().then(
    (text) => {
      if (!text.trim()) return;
      const mine = identity === room.localParticipant?.identity;
      const at = Math.round((Date.now() - started) / 1000);
      console.log(`[+${at}s] caption, ${mine ? 'assistant heard the caller say' : 'assistant said'}: ${text.trim()}`);
    },
    () => {},
  );
});

await room.connect(url, token);
await session.start({
  agent: caller,
  room,
  // The other side of this call is the assistant, which joins as an agent.
  inputOptions: { participantKinds: [ParticipantKind.AGENT], closeOnDisconnect: false },
  record: false,
});
console.log(`practice call ${id} started in room ${room.name}`);
