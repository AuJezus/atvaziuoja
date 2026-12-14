# Atvažiuoja

[atvaziuoja.lt](https://atvaziuoja.lt) — a Vilnius marketplace that takes a household job request, interviews the customer with an AI chatbot, and hands a structured brief to ops so a tradesperson can be confirmed for a visit.

Customers describe plumbing, electrical, furniture, painting, cleaning, garden, or “I don’t know” work. The wizard collects facts, photos, schedule, and contact details. Ops confirm in an admin panel; the customer gets SMS/email and a public status page.

## Demo

- **Live:** [atvaziuoja.lt](https://atvaziuoja.lt)
- **Request flow:** [/uzklausa](https://atvaziuoja.lt/uzklausa)
- **Locales:** Lithuanian (default), English, Russian (`next-intl`)

## What it does

**Gemini interview chatbot** (`/api/wizard/assist`)

- Gemini 2.5 Flash via the Vercel AI SDK, with **Zod-validated structured output** (not free-form chat).
- Asks one fact at a time from a per-job checklist (wall type, leak location, access, …), with quick replies and optional photos.
- Understands uploaded images, extracts facts, and produces a customer summary plus a Lithuanian tradesperson brief.
- Estimates labor price and duration against Vilnius catalog bands, with a confidence flag.
- Rate-limited, SSRF-safe image handling, turn caps, and off-topic detection.

**Request lifecycle**

1. Customer: category → problems → AI interview → schedule/address → contacts.
2. Drafts autosave to the DB so refresh does not lose the flow.
3. Ops: Telegram alert + `/admin` — review the brief, confirm the visit.
4. Customer: SMS/email + `/uzklausa/[code]` — status or cancel.

**Also included**

- Programmatic service pages per category/problem, sitemap, JSON-LD, Google Ads conversion ping.
- Lithuanian address autocomplete (postit.lt).
- Optional Telegram, Resend, and Twilio — skipped cleanly when env vars are unset.

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui |
| Data | Drizzle ORM + SQLite locally / Turso (libSQL) in production |
| AI | Google Gemini (`@ai-sdk/google`), structured `Output.object` |
| i18n | next-intl (lt / en / ru) |
| Notify | Telegram Bot API, Resend, Twilio |
| Deploy | Vercel (`pnpm build` runs migrations first) |

## Architecture

```
Customer wizard  →  /api/wizard/draft (autosave)
                 →  /api/wizard/assist (Gemini interview)
                 →  server action createRequest
                        ↓
              SQLite / Turso (requests, drafts, leads)
                        ↓
         Telegram (ops) · Resend/Twilio (customer)
                        ↓
              /admin  ·  /uzklausa/[code]
```

Key files:

- `src/app/api/wizard/assist/route.ts` — interview agent, schema, safety limits
- `src/config/job-questions.ts` — per-job facts the model is allowed to ask
- `src/config/catalog.ts` — services, price/duration bands
- `src/db/schema.ts` — leads, wizard drafts, requests (including AI transcript/facts)
- `src/lib/notifications.ts` — Telegram / email / SMS fan-out
- `src/app/admin/` — password-gated ops inbox
- `src/app/darbastalis/` — pro dashboard (Lithuanian only): income overview, jobs, clients, calendar with free slots, quotes, invoices and cash receipts (customer link at `/d/[token]`), income and expense journal with a VMI-layout CSV. Pros sign in with a one-time emailed link (needs `RESEND_*`), or a link created on `/admin/pros/[id]`. Without Resend in development the link is printed to the server log.

## Setup

```bash
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

Admin: [http://localhost:3000/admin](http://localhost:3000/admin) — password from `ADMIN_PASSWORD`.

The chatbot stays disabled until `GEMINI_API_KEY` is set; the rest of the wizard still works.

## Database

**Local:** SQLite file via `DATABASE_URL=file:./data/atvaziuoja.db` (default). No Docker.

Schema changes:

1. Edit `src/db/schema.ts`
2. `pnpm db:generate --name <short-name>` — SQL lands under `drizzle/`
3. `pnpm db:migrate` locally (deploy also migrates during `pnpm build`)

**Production (Vercel + Turso):**

1. Create a Turso DB and token.
2. Set `DATABASE_URL=libsql://...` and `DATABASE_AUTH_TOKEN=...` on Vercel.
3. Deploy — the production build runs `scripts/migrate.mjs` (drizzle migrate plus checks) before `next build`. Preview builds skip migrations because they share the production database.

Use `pnpm db:push` only for throwaway local tinkering.

## Environment

See `.env.example`. Minimum to run locally: `ADMIN_PASSWORD` and `DATABASE_URL`. Optional: `GEMINI_API_KEY`, Telegram, Resend, Twilio, `POSTIT_API_KEY`.
