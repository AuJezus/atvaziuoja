import type { AiTriage, Request } from "@/db/schema";

/**
 * The parts of triage that need no AI: the fallback used when Gemini is not
 * configured or fails, and the guard rails applied to whatever it returns.
 * Pure functions, so a request is never left without a summary and a draft.
 */

type TriageInput = Pick<
  Request,
  | "urgency"
  | "description"
  | "aiSummary"
  | "aiSummaryLt"
  | "imageUrls"
  | "aiDone"
  | "name"
  | "publicCode"
>;

export type ReplyLocale = "lt" | "en" | "ru";

export function replyLocale(locale: string | null | undefined): ReplyLocale {
  return locale === "en" || locale === "ru" ? locale : "lt";
}

const MAX_REPLY_CHARS = 600;

/** A reply that promises nothing we cannot keep: no time, no price, no name. */
export function fallbackReply(
  request: Pick<Request, "name" | "publicCode">,
  locale: string | null | undefined,
) {
  const firstName = request.name.trim().split(/\s+/)[0] || request.name.trim();
  switch (replyLocale(locale)) {
    case "en":
      return `Hello ${firstName}, thank you for your request ${request.publicCode}. We are looking for a suitable specialist now and will message you as soon as we have a time to offer. Atvažiuoja.lt`;
    case "ru":
      return `Здравствуйте, ${firstName}! Спасибо за заявку ${request.publicCode}. Мы уже подбираем мастера и напишем вам, как только сможем предложить время. Atvažiuoja.lt`;
    default:
      return `Sveiki, ${firstName}, ačiū už užklausą ${request.publicCode}. Jau ieškome tinkamo meistro ir parašysime, kai tik galėsime pasiūlyti laiką. Atvažiuoja.lt`;
  }
}

export function fallbackTriage(request: TriageInput, now: number): AiTriage {
  const missing: string[] = [];
  if (!request.imageUrls?.length) missing.push("No photo");
  if (!request.aiDone) missing.push("Interview was not finished");
  if (!request.description && !request.aiSummary && !request.aiSummaryLt) {
    missing.push("No description of the problem");
  }

  return {
    summary:
      request.aiSummary ??
      request.aiSummaryLt ??
      request.description ??
      "No description given.",
    priority: request.urgency === "planuojama" ? "normal" : "urgent",
    spamLikely: false,
    missing,
    nextStep: "Send the reply to the customer, then find a fixer for this job.",
    areaId: null,
    source: "rules",
    at: now,
  };
}

/**
 * Keeps a model answer inside what the admin screen can show and what we are
 * willing to send: bounded lengths, a known area id, and a customer who asked
 * for today is never downgraded below urgent.
 */
export function sanitizeTriage(
  raw: {
    summary: string;
    priority: string;
    spamLikely: boolean;
    missing: string[];
    nextStep: string;
    areaId: string | null;
  },
  request: Pick<Request, "urgency">,
  knownAreaIds: readonly string[],
  now: number,
): AiTriage {
  const askedForToday = request.urgency !== "planuojama";
  const priority: AiTriage["priority"] =
    raw.priority === "urgent" || raw.priority === "low"
      ? raw.priority
      : "normal";

  return {
    summary: raw.summary.trim().slice(0, 400),
    priority: askedForToday && !raw.spamLikely ? "urgent" : priority,
    spamLikely: raw.spamLikely,
    missing: raw.missing
      .map((item) => item.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 5),
    nextStep: raw.nextStep.trim().slice(0, 240),
    areaId:
      raw.areaId && raw.areaId !== "all" && knownAreaIds.includes(raw.areaId)
        ? raw.areaId
        : null,
    source: "ai",
    at: now,
  };
}

/** Model drafts are trimmed; an empty or runaway one falls back to the template. */
export function sanitizeReply(
  draft: string | null | undefined,
  request: Pick<Request, "name" | "publicCode">,
  locale: string | null | undefined,
) {
  const text = (draft ?? "").trim();
  if (text.length < 20 || text.length > MAX_REPLY_CHARS) {
    return fallbackReply(request, locale);
  }
  return text;
}
