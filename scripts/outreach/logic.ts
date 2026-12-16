import type { Contact, ContactKind, ContactStatus, State } from "./types";

export const SIGNUP_URL = "https://atvaziuoja.lt/meistrams";

const LEGAL_FORM = /(?:^|[\s,(])(UAB|MB|AB|VšĮ|IĮ)(?=[\s,).]|$)/;

export function legalForm(name: string) {
  return LEGAL_FORM.exec(name)?.[1] ?? "";
}

/**
 * Lithuanian law (ERĮ art. 81) treats the two groups differently: a legal
 * person may get an unsolicited offer if every mail carries an opt-out; a
 * natural person (individuali veikla, verslo liudijimas) needs prior
 * consent. Anything without a legal form in its name counts as a person,
 * so a mislabelled sole trader never gets the looser treatment.
 */
export function classify(row: { name: string; email: string }): ContactKind | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email.trim())) return null;
  return legalForm(row.name) ? "entity" : "person";
}

/** Minimal RFC 4180 CSV parser (quotes, commas and newlines in cells). */
export function parseCsv(input: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const text = input.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ""));
  if (!header) return [];
  return body.map((r) =>
    Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])),
  );
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** Date (YYYY-MM-DD), hour and weekday in Vilnius, whatever the host's zone. */
export function vilniusNow(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Vilnius",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      weekday: "short",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    weekend: parts.weekday === "Sat" || parts.weekday === "Sun",
  };
}

export function batchIsDue(
  state: Pick<State, "lastBatchDate">,
  now: Date,
  sendHour: number,
  untilHour = 17,
) {
  const v = vilniusNow(now);
  // Business mail only: weekdays, inside working hours.
  if (v.weekend || v.hour < sendHour || v.hour >= untilHour) return false;
  return state.lastBatchDate !== v.date;
}

/** Solo fixers and small partnerships first: they are the likeliest to join. */
function invitePriority(c: Contact) {
  if (c.kind === "person") return 0;
  return c.legalForm === "MB" || c.legalForm === "IĮ" ? 1 : 2;
}

/**
 * Who gets the invitation today: individual fixers first, then MB/IĮ, then
 * bigger companies. With target "entities" natural persons are left out.
 */
export function pickBatch(
  contacts: Contact[],
  opts: { limit: number; target: "all" | "entities" },
): Contact[] {
  return contacts
    .filter((c) => c.status === "new" && c.audience !== "partner")
    .filter((c) => opts.target === "all" || c.kind === "entity")
    .sort((a, b) => invitePriority(a) - invitePriority(b))
    .slice(0, Math.max(0, opts.limit));
}

/** Partner companies waiting for their one email. Registered companies only, whatever was imported. */
export function pickPartners(contacts: Contact[], limit: number): Contact[] {
  return contacts
    .filter((c) => c.status === "new" && c.audience === "partner" && c.kind === "entity")
    .slice(0, Math.max(0, limit));
}

const DAY_MS = 24 * 3600 * 1000;
const JOB_COOLDOWN_MS = 3 * DAY_MS;
/** Someone who has never answered gets this many emails from us, ever. */
export const MAX_UNANSWERED_EVER = 2;
/** Someone who answered before gets this many in a row without an answer. */
const MAX_UNANSWERED_IN_A_ROW = 3;

export function hasReplied(c: Contact) {
  return c.messages.some((m) => m.dir === "in");
}

/** Emails from us since their last one (or since the start). */
export function unanswered(c: Contact) {
  let n = 0;
  for (let i = c.messages.length - 1; i >= 0 && c.messages[i].dir === "out"; i--) n++;
  return n;
}

/** Two emails and never a word back: that is a no. We stop writing. */
export function wentSilent(c: Contact) {
  return !hasReplied(c) && outCount(c) >= MAX_UNANSWERED_EVER;
}

/**
 * May this contact be offered a job right now? Never the ones who said no
 * or stop, nobody who keeps not answering, and nobody we wrote to in the
 * last three days who has not answered yet: unanswered mail piling up is
 * how you get marked as spam.
 */
export function eligibleForJob(c: Contact, now: Date) {
  if (c.audience === "partner") return false;
  if (["opted_out", "bounced", "declined", "handoff", "skipped", "silent"].includes(c.status)) return false;
  if (wentSilent(c) || unanswered(c) >= MAX_UNANSWERED_IN_A_ROW) return false;
  if (c.status !== "contacted") return true;
  const lastOut = [...c.messages].reverse().find((m) => m.dir === "out");
  return !lastOut || now.getTime() - Date.parse(lastOut.at) > JOB_COOLDOWN_MS;
}

/**
 * One gentle reminder: for a contact who got exactly one email from us,
 * never answered, and has had `afterDays` days to do so.
 */
export function followUpDue(c: Contact, now: Date, afterDays: number) {
  // Partner companies get one email and no reminder.
  if (c.audience === "partner") return false;
  if (afterDays <= 0 || c.status !== "contacted" || hasReplied(c) || outCount(c) !== 1) return false;
  return now.getTime() - Date.parse(c.messages[0].at) >= afterDays * DAY_MS;
}

const OPT_OUT_PATTERNS = [
  /^\s*ne[.!\s]*$/i,
  /^\s*stop[.!\s]*$/i,
  /unsubscribe/i,
  /atsisak(au|ome)/i,
  /ne(be)?ra[šs]ykit/i,
  /ne(be)?si[uų]skit/i,
  /nepageidauj/i,
  /i[šs]trinkit/i,
  /pa[šs]alinkit/i,
  /do not (email|contact|write)/i,
  /remove (me|us)/i,
];

/** Hard keyword check so an opt-out is honoured even if the model misreads it. */
export function looksLikeOptOut(text: string) {
  const fresh = stripQuoted(text);
  return OPT_OUT_PATTERNS.some((p) => p.test(fresh));
}

/** Drop the quoted earlier messages a mail client appends under a reply. */
export function stripQuoted(text: string) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    if (/^\s*>/.test(line)) continue;
    if (
      /^\s*(On .+ wrote:|.+ ra[šs][ėe]:|-{2,}\s*(Original Message|Originalus lai[šs]kas|Forwarded message).*|_{5,}|From: .+|Nuo: .+)\s*$/i.test(
        line,
      ) ||
      /^\s*\d{4}[-.]\d{2}[-.]\d{2}.{0,40}(ra[šs][ėe]|wrote)/i.test(line) ||
      /^\s*20\d\d m\. .+ ra[šs][ėe]:?\s*$/i.test(line)
    ) {
      break;
    }
    out.push(line);
  }
  return out.join("\n").trim();
}

export function isAutoReply(headers: Map<string, string>, from: string) {
  const auto = (headers.get("auto-submitted") ?? "").toLowerCase();
  if (auto && auto !== "no") return true;
  if (headers.has("x-autoreply") || headers.has("x-autorespond")) return true;
  const precedence = (headers.get("precedence") ?? "").toLowerCase();
  if (["bulk", "junk", "auto_reply", "list"].includes(precedence)) return true;
  return isBounceSender(from);
}

/**
 * A notice that OUR mail provider refused to send the message (Google's
 * "Message blocked", status 5.7.x, spam or policy wording). The address is
 * fine; it is our sending that is in trouble.
 */
export function looksBlocked(text: string) {
  return /message blocked|message rejected|mail\/answer\/69585|\b5\.7\.\d+\b|suspected spam|sending limit|rate limit|policy/i.test(text);
}

export function isBounceSender(from: string) {
  return /^(mailer-daemon|postmaster|no-?reply|bounce)[^@]*@/i.test(from.trim());
}

/**
 * Which contact does an incoming mail belong to? First by the sender's
 * address, then by the Message-IDs it answers (companies often reply from
 * a different mailbox than the one we wrote to).
 */
export function matchContact(
  contacts: Contact[],
  from: string,
  refs: string[],
): Contact | undefined {
  const f = normalizeEmail(from);
  const byAddress = contacts.find(
    (c) => c.email === f || c.aliases.includes(f),
  );
  if (byAddress) return byAddress;
  if (!refs.length) return undefined;
  const wanted = new Set(refs);
  return contacts.find((c) =>
    c.messages.some(
      (m) => m.dir === "out" && m.messageId && wanted.has(m.messageId),
    ),
  );
}

const CLOSED: ContactStatus[] = ["opted_out", "bounced"];

/** Contacts we must never email again, whatever else happens. */
export function isClosed(c: Contact) {
  return CLOSED.includes(c.status);
}

export function outCount(c: Contact) {
  return c.messages.filter((m) => m.dir === "out").length;
}

export function replySubject(subject: string) {
  const s = subject.trim() || "Atvažiuoja.lt";
  return /^(re|ats)\s*:/i.test(s) ? s : `Re: ${s}`;
}

export function transcript(c: Contact) {
  return c.messages
    .map((m, i) => {
      const who = m.dir === "out" ? "MES (Atvažiuoja.lt)" : `JIE (${c.name})`;
      const body = m.dir === "in" ? stripQuoted(m.text) || m.text : m.text;
      return `--- ${i + 1}. ${who}, ${m.at.slice(0, 16).replace("T", " ")} | Tema: ${m.subject}\n${body}`;
    })
    .join("\n\n");
}

/** Pull the first JSON object out of a model answer. */
export function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no JSON in model answer");
  return JSON.parse(cleaned.slice(start, end + 1));
}
