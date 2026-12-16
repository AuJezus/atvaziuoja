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

## Local checks

```sh
pnpm typecheck
pnpm test
```
