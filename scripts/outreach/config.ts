import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Mode } from "./types";

if (existsSync(".env")) process.loadEnvFile(".env");

const env = (key: string, fallback = "") => process.env[key]?.trim() || fallback;
const int = (key: string, fallback: number) => {
  const n = Number.parseInt(env(key), 10);
  return Number.isFinite(n) ? n : fallback;
};

const mode = env("OUTREACH_MODE", "dry") as Mode;
if (!["dry", "approve", "auto"].includes(mode)) {
  throw new Error(`OUTREACH_MODE must be dry, approve or auto (got "${mode}")`);
}

const here = path.dirname(new URL(import.meta.url).pathname);
/** The first name the emails are written under. Should match the mailbox owner. */
const senderName = env("OUTREACH_SENDER_NAME", "Augustas");
const read = (file: string) =>
  readFileSync(path.join(here, file), "utf8").replace(/\{\{sender\}\}/g, senderName);

const dataDir = path.resolve(env("OUTREACH_DATA_DIR", "data/outreach"));

export const config = {
  mode,
  dataDir,
  statePath: path.join(dataDir, "state.json"),
  previewPath: path.join(dataDir, "preview.md"),
  dailyLimit: int("OUTREACH_DAILY_LIMIT", 5),
  /**
   * Who gets the invitation. "all" (the owner's choice, 2026-12-14) invites
   * individual fixers and companies alike, individuals first. "entities"
   * limits invitations to registered legal persons (UAB, MB, IĮ...), the
   * only group Lithuanian law lets you write to without prior consent.
   */
  target: env("OUTREACH_TARGET", "all") as "all" | "entities",
  /** How many fixers are offered one customer job. First yes gets it. */
  jobFanout: int("OUTREACH_JOB_FANOUT", 5),
  /** At most this many jobs are offered per day; the rest go to the owner. Stops a flood of junk requests reaching fixers. */
  maxJobsPerDay: int("OUTREACH_MAX_JOBS_PER_DAY", 4),
  /** Offer new customer requests from the site's database automatically. */
  watchRequests: env("OUTREACH_WATCH_REQUESTS", "false") === "true",
  jobInboxDir: path.join(dataDir, "jobs-inbox"),
  /** Days of silence before the one reminder goes out. 0 turns reminders off. */
  followUpDays: int("OUTREACH_FOLLOWUP_DAYS", 7),
  /** At most this many reminders per day, on top of the invitations. */
  followUpLimit: int("OUTREACH_FOLLOWUP_LIMIT", 5),
  /** Let the agent search the web for new fixers by itself (needs the Claude brain). */
  discover: env("OUTREACH_DISCOVER", "true") === "true",
  /** Search when fewer than this many contacts are still waiting for an invitation. */
  discoverLowWater: int("OUTREACH_DISCOVER_BELOW", 10),
  /** At most this many new fixers are added per search. */
  discoverLimit: int("OUTREACH_DISCOVER_LIMIT", 10),
  /** Hours to wait between two searches. */
  discoverEveryHours: int("OUTREACH_DISCOVER_EVERY_HOURS", 12),
  /** Emails per weekday to partner companies (rental managers, shops...). 0 = this audience is off. */
  partnerLimit: int("OUTREACH_PARTNER_LIMIT", 0),
  /**
   * Minutes between two cold emails, give or take 30 %. The day's emails are
   * spread over working hours instead of leaving in one burst, which is what
   * a mail provider's spam filter looks for. 0 = the old single round.
   */
  dripMinutes: int("OUTREACH_DRIP_MINUTES", 45),
  /** Hours without any cold email after our mail provider blocks one. */
  blockPauseHours: int("OUTREACH_BLOCK_PAUSE_HOURS", 48),
  sendHour: int("OUTREACH_SEND_HOUR", 9),
  sendUntilHour: int("OUTREACH_SEND_UNTIL_HOUR", 17),
  /** After this many emails from us in one conversation a human takes over. */
  maxOurMessages: int("OUTREACH_MAX_MESSAGES", 5),
  /** Seconds between two invitations, so a batch does not look like a blast. */
  sendGapSeconds: int("OUTREACH_SEND_GAP_SECONDS", 45),
  pollSeconds: int("OUTREACH_POLL_SECONDS", 120),
  brain: env("OUTREACH_BRAIN", "claude") as "claude" | "gemini",
  claudeBin: env("OUTREACH_CLAUDE_BIN", "claude"),
  claudeModel: env("OUTREACH_CLAUDE_MODEL"),
  geminiModel: env("OUTREACH_GEMINI_MODEL", "gemini-3.5-flash-lite"),
  senderName,
  fromName: env("OUTREACH_FROM_NAME", `${senderName}, Atvažiuoja.lt`),
  signature: env("OUTREACH_SIGNATURE", `Pagarbiai,\n${senderName}\nAtvažiuoja.lt`).replace(/\\n/g, "\n"),
  optOutLine: env(
    "OUTREACH_OPT_OUT_LINE",
    "Jei nenorite gauti mūsų laiškų, atsakykite „Ne“ ir daugiau nerašysime.",
  ),
  mail: {
    user: env("OUTREACH_EMAIL"),
    pass: env("OUTREACH_EMAIL_PASSWORD"),
    imapHost: env("OUTREACH_IMAP_HOST", "imap.gmail.com"),
    imapPort: int("OUTREACH_IMAP_PORT", 993),
    smtpHost: env("OUTREACH_SMTP_HOST", "smtp.gmail.com"),
    smtpPort: int("OUTREACH_SMTP_PORT", 465),
  },
  telegram: {
    // Its own bot if set: the buttons need getUpdates, which a webhook on the site's bot would block.
    token: env("OUTREACH_TELEGRAM_BOT_TOKEN", env("TELEGRAM_BOT_TOKEN")),
    chatId: env("TELEGRAM_CHAT_ID"),
  },
  facts: read("facts.md"),
  inviteTemplate: read("invite-template.md"),
  jobTemplate: read("job-template.md"),
  followUpTemplate: read("followup-template.md"),
  partnerTemplate: read("partner-template.md"),
};

export function requireMail() {
  if (!config.mail.user || !config.mail.pass) {
    throw new Error(
      "Set OUTREACH_EMAIL and OUTREACH_EMAIL_PASSWORD in .env (see scripts/outreach/README.md).",
    );
  }
}
