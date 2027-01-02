# AI call agent

Answers calls to the business number when nobody picks up. The SIM forwards
unanswered calls to an internet number; LiveKit hands each call to this agent,
which talks to the caller in Lithuanian through Gemini Live, writes down what
they need and reports it to the site (`/api/calls/result`), which notifies ops
on Telegram.

It is a separate project from the website: its own `package.json`, Node 24,
deployed to LiveKit Cloud (free Build plan), not to Vercel.

## Secrets

Set on the LiveKit agent (see `.env.example`):

- `GOOGLE_API_KEY`: Gemini API key from Google AI Studio.
- `SITE_URL`: `https://atvaziuoja.lt`.
- `AI_CALL_SECRET`: any long random value; the same value must be set as
  `AI_CALL_SECRET` in the site's Vercel environment.

## Deploy

```sh
cd call-agent
lk cloud auth        # links the CLI to the LiveKit Cloud project
lk agent create      # first time; later: lk agent deploy
lk agent status
lk agent logs
```

## Phone line

1. Inbound SIP trunk in LiveKit for the internet number.
2. Dispatch rule: one room per caller, agent name `atvaziuoja-calls`.
3. At the number's provider, point the number at the project's SIP address.
4. On the phone: forward unanswered calls to the internet number.

## What is deployed (2026-12-17)

- LiveKit Cloud project `atvaziuoja` (`p_3bhewc4pgzb`), EU region, owned by
  the julija@ account. Agent observability (recording) is off on purpose.
- Agent `CA_Xco9hXDS9Wkm`, region eu-central, name `atvaziuoja-calls`.
- Inbound trunk `zadarma-vilnius` (`ST_MSNbcEPgohmg`) for +370 5 208 9246.
- Dispatch rule `SDR_VGgGLKVsr32G`: one room per caller, prefix `call-`.
- SIP host the number's provider (Zadarma) sends calls to:
  `3bhewc4pgzb.sip.livekit.cloud`.
- Deployed from a clone on the owner's Mac
  (`~/code/personal/atvaziuoja-call-agent`), where `.env.secrets` and the
  generated `livekit.toml` live. Redeploy there with `lk agent deploy`.

## Local checks

```sh
pnpm typecheck
pnpm test
```

## Practice calls

`src/test-caller.ts` is an AI that plays a customer or a fixer and talks to the
deployed assistant by voice inside a LiveKit room, with no phone line. The
scenarios are in `src/test-scenarios.ts` (`node src/test-caller.ts list`).

A practice call is an explicit dispatch of the assistant with metadata
`{"test":"<role>"}`. With it the site answers lookups with made-up orders,
sends no SMS and no Telegram note, and saves the call marked `BANDOMASIS`, so it
can be read with the admin tool `list_calls`. Phone calls never carry that
metadata.

One call, with the `lk` CLI linked to the project:

1. `ROLE=$(node src/test-caller.ts role lt-new-order)` and a fresh room name,
   e.g. `ROOM=practice-$(date +%s)`.
2. Dispatch the assistant into the room:
   `lk dispatch create --new-room --room "$ROOM" --agent-name atvaziuoja-calls --metadata "{\"test\":\"$ROLE\"}"`
3. Make a join token for the caller (identity `practice-caller`, a normal
   participant, a few minutes valid) with `lk token create --join --room "$ROOM" --identity practice-caller`.
4. `LIVEKIT_URL=wss://<subdomain>.livekit.cloud LIVEKIT_TOKEN=<token> node src/test-caller.ts call lt-new-order`
   (`GOOGLE_API_KEY` is read from `.env.secrets`). It prints what the caller
   side heard and said when the call ends.

Both sides use Gemini Live, so every practice call counts twice against the
key's limits.

To try another voice model on a practice call only, add it to the dispatch
metadata: `{"test":"<role>","model":"gemini-4-live"}` (and set
`GEMINI_LIVE_MODEL` for the caller side if it should use it too). Real calls
use `GEMINI_LIVE_MODEL` or the default in `src/main.ts`.
