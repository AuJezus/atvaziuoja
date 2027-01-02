import { timingSafeEqual } from "node:crypto";

/**
 * AI call answerer, site side. The business SIM forwards unanswered calls to
 * an internet number; LiveKit hands the call to our agent (call-agent/), which
 * talks to the caller with Gemini Live. When the call ends the agent reports
 * what it learned to /api/calls/result and ops get it on Telegram.
 */

/** The agent proves itself with the secret both sides hold. */
export function isCallAgent(
  authorization: string | null,
  env: Record<string, string | undefined> = process.env,
) {
  const secret = env.AI_CALL_SECRET?.trim();
  if (!secret) return false;
  const given = Buffer.from(authorization ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type SavedJob = {
  problem: string;
  address: string | null;
  when: string | null;
  name: string | null;
  note: string | null;
  /** The language the caller spoke, so texts to them follow it. */
  language: CallLanguage | null;
};

export type CallLanguage = "lt" | "en" | "ru";

export type CallLine = { who: "caller" | "ai"; text: string };

/** Something the assistant did for the caller or passed on during a call. */
export type CallAction = { kind: string; text: string };

export type CallResult = {
  caller: string | null;
  seconds: number;
  job: SavedJob | null;
  actions: CallAction[];
  transcript: CallLine[];
  /** Set when the call broke off because something failed on our side. */
  problem: string | null;
  /**
   * Set for a practice call made by our own test caller: who it pretended
   * to be. Such a call is saved for reading and nothing else happens.
   */
  test: CallTestRole | null;
  /** The assistant could not talk: the caller heard the recorded message. */
  failed: boolean;
};

export const CALL_TEST_ROLES = [
  "unknown",
  "customer",
  "fixer",
  "lead",
] as const;
export type CallTestRole = (typeof CALL_TEST_ROLES)[number];

/** The practice role in a request from the agent, or null for a real call. */
export function callTestRole(value: unknown): CallTestRole | null {
  return CALL_TEST_ROLES.find((role) => role === value) ?? null;
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function parseJob(value: unknown): SavedJob | null {
  if (!value || typeof value !== "object") return null;
  const job = value as Record<string, unknown>;
  const problem = text(job.problem, 600);
  if (!problem) return null;
  return {
    problem,
    address: text(job.address, 300),
    when: text(job.when, 200),
    name: text(job.name, 120),
    note: text(job.note, 600),
    language:
      job.language === "lt" || job.language === "en" || job.language === "ru"
        ? job.language
        : null,
  };
}

/** Reads the agent's report; everything in it is treated as untrusted text. */
export function parseCallResult(body: unknown): CallResult | null {
  if (!body || typeof body !== "object") return null;
  const report = body as Record<string, unknown>;
  const caller = text(report.caller, 40);
  const seconds = Number(report.seconds);
  const transcript: CallLine[] = [];
  if (Array.isArray(report.transcript)) {
    for (const line of report.transcript.slice(0, 200)) {
      if (!line || typeof line !== "object") continue;
      const { who, text: said } = line as { who?: unknown; text?: unknown };
      const clean = text(said, 1000);
      if (clean && (who === "caller" || who === "ai")) {
        transcript.push({ who, text: clean });
      }
    }
  }
  const actions: CallAction[] = [];
  if (Array.isArray(report.actions)) {
    for (const action of report.actions.slice(0, 20)) {
      if (!action || typeof action !== "object") continue;
      const { kind, text: what } = action as { kind?: unknown; text?: unknown };
      const cleanKind = text(kind, 40);
      if (cleanKind)
        actions.push({ kind: cleanKind, text: text(what, 600) ?? "" });
    }
  }
  return {
    actions,
    caller: caller && /^\+?[\d\s]{5,20}$/.test(caller) ? caller : null,
    seconds: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0,
    job: parseJob(report.job),
    transcript,
    problem: text(report.problem, 300),
    test: callTestRole(report.test),
    failed: report.failed === true,
  };
}

/**
 * What the caller's request form starts with: the words the assistant wrote
 * down, for the caller to check. The address is left for the form to look
 * up, so a half-heard street never becomes the job's address unchecked.
 */
export function callDraftValues(job: SavedJob, caller: string) {
  const description = [
    job.problem,
    job.when ? `Laikas: ${job.when}` : null,
    job.note,
  ]
    .filter(Boolean)
    .join("\n");
  return {
    description,
    address: job.address ?? "",
    name: job.name ?? "",
    phone: caller,
  };
}

/** The text a caller gets after the call, with their form's link. */
export function callFollowUpText(link: string, language?: CallLanguage | null) {
  const short = link.replace(/^https?:\/\//, "");
  if (language === "en")
    return `Atvaziuoja.lt: thank you for calling. Please check your order, add the exact address and send it: ${short}`;
  if (language === "ru")
    return `Atvaziuoja.lt: спасибо за звонок. Проверьте заказ, укажите точный адрес и отправьте: ${short}`;
  return `Atvaziuoja.lt: aciu uz skambuti. Patikrinkite uzsakyma, nurodykite tikslu adresa ir issiuskite: ${short}`;
}

/** The text a caller gets when the assistant could not answer them. */
export function callSorryText(link: string) {
  return `Atvaziuoja.lt: atsiprasome, siuo metu negalejome atsiliepti. Uzsakyma pateikite cia per 1 min., meistra surasime ir parasysime SMS: ${link.replace(/^https?:\/\//, "")}`;
}

/** What became of the text to the caller, for the ops note. */
export type CallFollowUp = "sent" | "not-sent" | null;

/** The Telegram note ops get after every answered call. */
export function callSummary(result: CallResult, followUp: CallFollowUp = null) {
  const { job } = result;
  const lines = [
    result.failed
      ? `🚨 AI NEGALĖJO atsiliepti į skambutį${result.caller ? ` nuo ${result.caller}` : ""} (${result.seconds} s)`
      : `📞 AI atsiliepė į skambutį${result.caller ? ` nuo ${result.caller}` : ""} (${result.seconds} s)`,
  ];
  if (result.failed) {
    lines.push(
      followUp === "sent"
        ? "Skambinusysis išgirdo įrašytą atsiprašymą ir gavo SMS su užklausos nuoroda."
        : "Skambinusysis išgirdo įrašytą atsiprašymą. SMS NEIŠSIŲSTA: perskambinkite.",
    );
    if (result.problem) lines.push(`⚠️ ${result.problem}`);
    return lines.join("\n");
  }
  if (job) {
    lines.push(`🔧 ${job.problem}`);
    if (job.address) lines.push(`📍 ${job.address}`);
    if (job.when) lines.push(`🕐 ${job.when}`);
    if (job.name) lines.push(`👤 ${job.name}`);
    if (job.note) lines.push(`📝 ${job.note}`);
    lines.push(
      followUp === "sent"
        ? "✉️ Klientui išsiųsta SMS su nuoroda užsakymui patikrinti ir išsiųsti."
        : followUp === "not-sent"
          ? "⚠️ SMS su nuoroda klientui NEIŠSIŲSTA. Parašykite arba perskambinkite."
          : "Perskambinkite ir patvirtinkite laiką bei kainą.",
    );
  } else {
    lines.push(
      result.actions.length
        ? "Naujas užsakymas neužrašytas."
        : "Užsakymas neužrašytas. Perskambinkite, jei numeris nepažįstamas.",
    );
  }
  for (const action of result.actions) {
    lines.push(`➡️ ${action.kind}${action.text ? `: ${action.text}` : ""}`);
  }
  if (result.problem) lines.push(`⚠️ ${result.problem}`);
  if (result.transcript.length) {
    const talk = result.transcript
      .map((line) => `${line.who === "ai" ? "AI" : "Klientas"}: ${line.text}`)
      .join("\n");
    lines.push("", talk.length > 2500 ? `${talk.slice(0, 2500)}…` : talk);
  }
  return lines.join("\n");
}
