# Atvažiuoja.lt

MVP platforma, jungianti Vilniaus gyventojus su namų ir sodo meistrais. Klientas pateikia užklausą — jūs surandate meistrą ir patvirtinate vizitą.

## Stack

- Next.js (App Router) + TypeScript + Tailwind + shadcn/ui
- SQLite (local) / Turso (production) + Drizzle ORM
- Telegram / Resend / Twilio pranešimai (pasirinktinai)

## Setup

```bash
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm dev
```

Atidarykite [http://localhost:3000](http://localhost:3000).

Admin: [http://localhost:3000/admin](http://localhost:3000/admin) — slaptažodis iš `ADMIN_PASSWORD`.

## Database

**Local:** SQLite file via `DATABASE_URL=file:./data/atvaziuoja.db` (default). No Docker needed.

Schema changes:

1. Edit `src/db/schema.ts`
2. `pnpm db:generate --name <short-name>` — commits under `drizzle/`
3. `pnpm db:migrate` locally (or just deploy — `pnpm build` runs migrate first)

**Production (Vercel + Turso):**

1. Create a Turso DB and token (`turso db create`, `turso db tokens create`).
2. In Vercel project env vars set:
   - `DATABASE_URL=libsql://...`
   - `DATABASE_AUTH_TOKEN=...`
3. Deploy — build runs `pnpm db:migrate` before `next build`.

Use `pnpm db:push` only for throwaway local tinkering; prefer generate + migrate for anything that ships.

## Env

Žr. `.env.example`. Jei Telegram / Resend / Twilio raktai nenustatyti, pranešimai praleidžiami ir log'inami konsolėje.

## Flow

1. Klientas: `/uzklausa` — paslauga → problema → laikas/adresas → kontaktai
2. Ops: Telegram + `/admin` — patvirtinti vizitą
3. Klientas: SMS/email + `/uzklausa/[kodas]` — statusas / atšaukimas
