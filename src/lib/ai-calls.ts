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
};

export type CallLine = { who: "caller" | "ai"; text: string };

export type CallResult = {
  caller: string | null;
  seconds: number;
  job: SavedJob | null;
  transcript: CallLine[];
  /** Set when the call broke off because something failed on our side. */
  problem: string | null;
};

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
  return {
    caller: caller && /^\+?[\d\s]{5,20}$/.test(caller) ? caller : null,
    seconds: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0,
    job: parseJob(report.job),
    transcript,
    problem: text(report.problem, 300),
  };
}

/** The Telegram note ops get after every answered call. */
export function callSummary(result: CallResult) {
  const { job } = result;
  const lines = [
    `📞 AI atsiliepė į skambutį${result.caller ? ` nuo ${result.caller}` : ""} (${result.seconds} s)`,
  ];
  if (job) {
    lines.push(`🔧 ${job.problem}`);
    if (job.address) lines.push(`📍 ${job.address}`);
    if (job.when) lines.push(`🕐 ${job.when}`);
    if (job.name) lines.push(`👤 ${job.name}`);
    if (job.note) lines.push(`📝 ${job.note}`);
    lines.push("Perskambinkite ir patvirtinkite laiką bei kainą.");
  } else {
    lines.push("Užsakymas neužrašytas. Perskambinkite, jei numeris nepažįstamas.");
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
