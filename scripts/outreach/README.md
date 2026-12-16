# Fixer outreach agent

A program you leave running in a terminal. It does three things:

1. **Invites fixers.** Every weekday morning it emails a few fixers from your
   list, each mail tailored to what that fixer does, asking if they want to
   join Atvažiuoja.lt. Individual fixers go first, then MB/IĮ, then UAB.
2. **Offers customer jobs.** When a customer job comes in, an agent picks the
   fixers who fit best (trade, district, who already answered us) and emails
   them the job. The first one to say yes gets it; the rest are told it is gone.
3. **Answers replies.** It waits on the mailbox. Each new reply gets its own
   fresh Claude agent that reads the whole conversation with that fixer plus
   the fact sheet, and answers. When someone agrees, wants a job, opts out or
   asks something the agent must not answer, you get a Telegram message.

## Set up (once)

```bash
pnpm install
```

Add to `.env` (see the outreach block in `.env.example`):

- `OUTREACH_EMAIL` and `OUTREACH_EMAIL_PASSWORD`: the mailbox to send from.
  For Gmail turn on 2-step verification and create an
  [app password](https://myaccount.google.com/apppasswords). For another
  provider also set `OUTREACH_IMAP_HOST` and `OUTREACH_SMTP_HOST`.
- `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`: the same bot the site uses.
- Claude Code must be installed and signed in on this computer (`claude` in
  the terminal). The agent uses it to write, so replies cost nothing extra.
  To use the free Gemini key instead set `OUTREACH_BRAIN=gemini`.

Load the fixer list. In Google Sheets open the **Meistrai** tab, then
File → Download → CSV, and:

```bash
pnpm outreach import path/to/contacts.csv
pnpm outreach status
```

Importing again later only adds new rows. Rows without an email are skipped.

## Try it without sending anything

```bash
pnpm outreach preview "Žirmūnai, virtuvėje laša maišytuvas, trečiadienį 17-19, 40-60 eur"
```

writes today's invitations and that job offer to `data/outreach/preview.md`.
Nothing is sent and nothing is remembered.

```bash
pnpm outreach simulate info@example.lt "Kiek tai kainuoja?"
```

shows what the reply agent would do with that answer from that fixer.

## Run it

```bash
pnpm outreach
```

`OUTREACH_MODE` in `.env` decides what happens to each email:

| Mode | What happens |
| --- | --- |
| `dry` (default) | Nothing is sent. Every email is written to `data/outreach/preview.md`. |
| `approve` | Every email comes to Telegram with **Send** and **Skip** buttons. |
| `auto` | Emails go out on their own. You only get the alerts. |

Start with `approve`. Move to `auto` once you trust what you see.

Give it a customer job while it runs (from a second terminal):

```bash
pnpm outreach job "Antakalnis, pakabinti televizorių ant gipso sienos, šeštadienį ryte, 30-50 eur"
```

Or set `OUTREACH_WATCH_REQUESTS=true` and it offers every new request from
the site's database by itself (it needs `OUTREACH_DATABASE_URL` and
`OUTREACH_DATABASE_AUTH_TOKEN` for the live database in `.env`; a read-only
token is enough). The fixer is told the district, the job,
the time and the price estimate. The customer's name, phone, email and
street address are never read or sent.

The program only works while the terminal is open and the computer is awake.
Mail that arrives while it is off is answered when you start it again.

## Pace, and what happens when the mail provider blocks us

Cold emails (invitations, reminders, partner emails) do not leave in one
burst. One goes out, then the agent waits `OUTREACH_DRIP_MINUTES` (45, give
or take 30 %) before the next, weekdays between `OUTREACH_SEND_HOUR` and
`OUTREACH_SEND_UNTIL_HOUR`, until the day's limits are reached. You get one
Telegram note when the day is done. A job offer to several fixers is sent
with `OUTREACH_SEND_GAP_SECONDS` between them.

On 2026-12-16 Google blocked 4 of 10 invitations sent within 8 minutes
("Message blocked", 5.7.1). So when a notice from our own provider says a
message was blocked or rejected, the agent now:

- does not mark the address as dead (the contact goes back in the queue),
- stops all cold email for `OUTREACH_BLOCK_PAUSE_HOURS` (48) and tells you
  on Telegram; replies to fixers still go out,
- carries on by itself after the pause.

`pnpm outreach status` shows a pause. With the agent stopped,
`pnpm outreach resume` ends it early and `pnpm outreach requeue <email...>`
puts contacts wrongly marked as bounced back in the queue.

## People who do not answer

Nobody gets email after email. A fixer who never answers gets two emails
from us at most: the first one (invitation or a job offer) and one more,
either a job offer or, after `OUTREACH_FOLLOWUP_DAYS` (7) silent days, a
short reminder in the same thread (`followup-template.md`). After the
second unanswered email the contact is marked `silent` and is never written
to again. If they write to us later, the conversation opens again. A fixer
who has answered before gets at most three emails in a row without an answer.

## Fixers who already signed up

A fixer who has signed up on the site (a row in `pros`, not rejected) gets
matching jobs by email from the site itself. The agent reads those emails
from the database before every job and leaves them out, so nobody gets two
emails about one job. They also get no invitation or reminder, and count
as agreed.

## Finding new fixers by itself

When fewer than `OUTREACH_DISCOVER_BELOW` (10) contacts are left to invite,
or a real customer job fits nobody on the list, the agent starts a Claude
with web search (and nothing else) to find Vilnius fixers who print an email
on their own website. Our code then opens the page itself and keeps a fixer
only if that exact address is printed there, so a made-up address or a page
trying to trick the agent adds nobody. At most `OUTREACH_DISCOVER_LIMIT`
(10) are added per search, at most one search every 12 hours, and you get a
Telegram message listing who was added. They are invited in the normal
daily round. Listing sites and social networks are never used as a source.

Try it by hand, without saving or sending anything:

```
pnpm outreach discover
pnpm outreach discover "atrakinti užtrenktas duris"
```

Turn it off with `OUTREACH_DISCOVER=false`.

## Partner companies (customers, not fixers)

A second audience, off until `OUTREACH_PARTNER_LIMIT` is above 0: Vilnius
companies whose tenants, guests or buyers keep needing small jobs
(short-term and long-term rental managers, estate agencies, interior
designers, furniture, kitchen, electronics and appliance shops). Each gets
one short email (`partner-template.md`, fixed text per kind of company, no
model) pointing to `atvaziuoja.lt/uzklausa?utm_source=partner&utm_medium=email`.

- Registered companies only (UAB, MB, IĮ, AB): the legal form must be in the
  name and printed on the page where the email was found. Private persons
  are never written to as partners.
- One email, no reminder, never a job offer. The opt-out line is on it.
- A reply is not answered by the agent: you get it on Telegram and take over.
- The agent finds them itself, the same way it finds fixers, when fewer than
  three days' worth are waiting.

Try the search without saving or sending: `pnpm outreach discover partners`.

## Change what it says

- `invite-template.md`: the invitation. The agent may add one sentence about
  the fixer and adjust the trade wording, nothing else. If the model fails,
  the template is sent as written.
- `job-template.md`: the job offer. Filled in by code, never reworded.
- `facts.md`: the only things the reply agent is allowed to say about
  Atvažiuoja.lt. Anything not in there is handed to you.
- Signature and opt-out line: `OUTREACH_SIGNATURE`, `OUTREACH_OPT_OUT_LINE`.

## Safety rules built in

- Replies only go to fixers we wrote to. Mail from anyone else is left alone
  and never reaches the agent.
- "Ne", "neberašykite", "unsubscribe" and similar stop all mail to that
  fixer for good, without asking the model.
- The agent has no tools. It can only write text, links other than
  atvaziuoja.lt are refused, and anything malformed becomes a hand-off to you.
- After 5 mails from us in one conversation it hands over to you.
- A fixer who has not answered is not written to again for 3 days.
- Invitations go out on weekdays between 9:00 and 17:00 Vilnius time,
  5 per day by default (`OUTREACH_DAILY_LIMIT`), 45 seconds apart.

## The law, briefly

Lithuanian law (ERĮ art. 81, as amended in April 2026) lets you email
companies (UAB, MB, IĮ) without asking first if every mail has an opt-out.
Individuals, including individuali veikla and verslo liudijimas, formally
need prior consent, and a complaint to VDAI can end in a fine of
150–1,150 EUR. The owner chose to invite individuals too
(`OUTREACH_TARGET=all`). `OUTREACH_TARGET=entities` limits invitations to
registered companies.

## Tests

```bash
pnpm outreach:test
```
