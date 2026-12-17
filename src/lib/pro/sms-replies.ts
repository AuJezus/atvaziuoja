import { AI_MODEL } from "@/lib/ai-model";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, Output } from "ai";
import { z } from "zod";
import { isStopMessage, isYesMessage } from "@/lib/sms-gateway";

/**
 * What a fixer meant by the text they sent back. Fixers answer job texts in
 * their own words ("gerai", "tinka, kada?", "dabar negaliu") instead of
 * using the link, so a model reads each reply; the word lists are only the
 * fallback when the model is unavailable.
 */
export const replyKinds = ["yes", "no", "question", "stop", "other"] as const;
export type ReplyKind = (typeof replyKinds)[number];
export type ReplyReading = {
  kind: ReplyKind;
  /** A suggested answer for a person to send; never sent automatically. */
  draft: string | null;
  by: "ai" | "rules";
};

const NO_WORDS = /^(ne|no|nenoriu|negaliu|netinka|nedomina|aciu ne|ne aciu|нет|не)$/;

/** Without the model: STOP and plain yes/no words only, the rest is "other". */
export function readReplyByRules(message: string): ReplyReading {
  const plain = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\u0400-\u04ff ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  let kind: ReplyKind = "other";
  if (isStopMessage(message)) kind = "stop";
  else if (NO_WORDS.test(plain)) kind = "no";
  else if (isYesMessage(message)) kind = "yes";
  else if (message.includes("?")) kind = "question";
  return { kind, draft: null, by: "rules" };
}

const schema = z.object({
  kind: z.enum(replyKinds),
  draft: z.string().nullable(),
});

const SYSTEM = `You read SMS replies sent to Atvaziuoja.lt, a Vilnius service that passes home-repair jobs from customers to independent fixers. We texted a fixer either a job offer with a link ("klientas iesko meistro ... Ar imtumete? <link>") or an invitation to join. The fixer answered by SMS instead of opening the link. Replies are in Lithuanian, Russian or English, often without accents and with typos.

Classify the reply:
- yes: they agree, want the job or want to join (gerai, tinka, imu, galiu, ok, domina, taip, да, хорошо), even with a short remark.
- no: they refuse this job or are not interested now (ne, negaliu, netinka, uzimtas, ne mano sritis), but do not ask us to stop writing.
- stop: they ask not to be texted again, are angry about being contacted, or call it spam.
- question: they ask something or set a condition before deciding (price, address, when, who are you, how does it work).
- other: anything else, unclear, a wrong-number answer, an auto-reply.

When unsure between yes and anything else, do not choose yes.

For "question" and "other" also write "draft": a reply a human operator could send, in the fixer's language, at most 150 characters, plain letters without accents or emoji, friendly, no promises about price, pay or number of jobs, no invented facts. Facts you may use: joining is free; jobs are in Vilnius; the fixer agrees the price with the customer; details of a job are behind the link in our text; sign-up is at atvaziuoja.lt/meistrams. For yes, no and stop set draft to null.`;

/**
 * Reads one reply. Never throws: without a Gemini key, or when the call
 * fails, the rule-based reading is returned.
 */
export async function readReply(
  message: string,
  context: "offer" | "invite" | "unknown",
): Promise<ReplyReading> {
  const fallback = readReplyByRules(message);
  // An explicit STOP never depends on a model.
  if (fallback.kind === "stop") return fallback;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallback;
  try {
    const google = createGoogleGenerativeAI({ apiKey });
    const result = await generateText({
      model: google(AI_MODEL),
      output: Output.object({ schema }),
      system: SYSTEM,
      prompt: `Our last text to this fixer: ${context === "offer" ? "a job offer" : context === "invite" ? "an invitation to join" : "unknown"}.\nTheir reply: ${JSON.stringify(message.slice(0, 600))}`,
      abortSignal: AbortSignal.timeout(12_000),
    });
    const { kind, draft } = result.output;
    const wantsDraft = kind === "question" || kind === "other";
    return {
      kind,
      draft: wantsDraft && draft?.trim() ? draft.trim().slice(0, 300) : null,
      by: "ai",
    };
  } catch (error) {
    console.error("[sms reply] reading failed", error);
    return fallback;
  }
}
