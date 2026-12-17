import type { Request } from "@/db/schema";
import {
  customerLocaleOf,
  type CustomerLocale,
} from "@/lib/pro/customer-offer-texts";

/**
 * Words and rules of the step after a visit: the question to the fixer
 * ("is the job done?"), how their texted answer is read, and the review
 * request the customer gets. Pure functions; sending is done elsewhere.
 */

const HOUR = 3_600_000;

/** The fixer is asked this long after the visit was due to start. */
export const ASK_AFTER_MS = 3 * HOUR;
/** A visit older than this is never asked about: too late to be useful. */
export const ASK_WITHIN_MS = 10 * 24 * HOUR;
/** One reminder, this long after the first question. */
export const REMIND_AFTER_MS = 40 * HOUR;
export const MAX_ASKS = 2;

/**
 * Whether the booked fixer should be asked now. `visitAt` is when the visit
 * was due to start; `asked` is what they were already asked.
 */
export function closeoutAskDue(
  visitAt: number | null,
  asked: { askedAt: number | null; askCount: number; answered: boolean },
  now: number,
) {
  if (visitAt === null || asked.answered) return false;
  if (now < visitAt + ASK_AFTER_MS || now > visitAt + ASK_WITHIN_MS) {
    return false;
  }
  if (asked.askCount >= MAX_ASKS) return false;
  if (asked.askedAt === null) return true;
  return now >= asked.askedAt + REMIND_AFTER_MS;
}

/** One SMS segment is 160 plain characters. */
const SMS_SEGMENT = 160;

/**
 * The question texted to the booked fixer: one plain segment. They answer by
 * SMS (the price, or "ne") or on their job link.
 */
export function proCloseoutSms(code: string, link: string) {
  const short = link.replace(/^https?:\/\//, "");
  const full = `Atvaziuoja.lt: ar darbas ${code} atliktas? Atsakykite SMS: kiek gavote (pvz. 80) arba NE. Arba cia: ${short}`;
  return full.length <= SMS_SEGMENT
    ? full
    : `Atvaziuoja.lt: ar darbas ${code} atliktas? Atsakykite: ${short}`;
}

export type CloseoutReply =
  | { kind: "done"; price: number | null }
  | { kind: "not_done" }
  | { kind: "unknown" };

const NOT_DONE =
  /^(ne|no|dar ne|neivyko|neatlikta|neatliktas|neatlikau|nepadaryta|nepadariau|nebaigta|nebaigiau|neatvykau|nevaziavau|atsauke|atsaukta|atsisake|нет|не)\b/;
const DONE =
  /\b(taip|atlikta|atliktas|atlikau|padaryta|padariau|baigta|baigiau|sutvarkyta|sutvarkiau|done|yes|да|сделано|готово)\b/;

/**
 * Reads the fixer's texted answer to "is the job done?". A number is the
 * price they were paid; "ne" means it did not happen. Anything that could be
 * something else (a clock time, a date, a phone number, a long message) is
 * left to a person.
 */
export function readCloseoutReply(message: string): CloseoutReply {
  const plain = message
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  if (!plain || plain.length > 80) return { kind: "unknown" };
  if (NOT_DONE.test(plain)) return { kind: "not_done" };
  // 10:30, 12-23, 2026.12.23 or a phone number are not prices.
  if (/\d\s?[:/]\s?\d|\d{6,}|\d[.-]\d+[.-]\d/.test(plain)) {
    return { kind: "unknown" };
  }
  const numbers = plain.match(/\d+(?:[.,]\d{1,2})?/g) ?? [];
  if (numbers.length === 1) {
    const price = Number(numbers[0].replace(",", "."));
    if (price >= 1 && price <= 20_000) return { kind: "done", price };
    return { kind: "unknown" };
  }
  if (numbers.length === 0 && DONE.test(plain)) {
    return { kind: "done", price: null };
  }
  return { kind: "unknown" };
}

/** A price typed into a form: "80", "80,50", "80 €". Null when it is not one. */
export function cleanFinalPrice(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value.replace(/[€\s]|eur/gi, "").replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) return null;
  const price = Number(text);
  return price >= 0 && price <= 100_000 ? price : null;
}

/** The customer's first name, the only part of it shown with a review. */
export function reviewAuthorName(name: string) {
  const first =
    name
      .trim()
      .split(/\s+/)[0]
      ?.replace(/[^\p{L}'-]/gu, "") ?? "";
  if (!first) return "";
  return first[0].toLocaleUpperCase("lt") + first.slice(1, 30);
}

export const REVIEW_TEXT_MAX = 1_000;

/** Review text as stored: trimmed, single blank lines, null when empty. */
export function cleanReviewText(value: unknown) {
  if (typeof value !== "string") return null;
  const text = value
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, REVIEW_TEXT_MAX)
    .trim();
  return text || null;
}

export function cleanRating(value: unknown) {
  const rating = Number(value);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : null;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const reviewTexts: Record<
  CustomerLocale,
  {
    subject: (code: string) => string;
    hello: (name: string) => string;
    body: (who: string) => string;
    button: string;
    note: string;
    sms: (link: string) => string;
  }
> = {
  lt: {
    subject: (code) => `Kaip pavyko? Įvertinkite meistrą — ${code}`,
    hello: (name) => `Sveiki, ${name},`,
    body: (who) =>
      `${who} pažymėjo, kad darbas atliktas. Kaip viskas pavyko? Jūsų įvertinimas užtrunka pusę minutės ir padeda kitiems vilniečiams pasirinkti.`,
    button: "Įvertinti meistrą",
    note: "Jei darbas neatliktas arba kas nors nepavyko, tame pačiame puslapyje galite mums apie tai pranešti.",
    sms: (link) =>
      `Atvaziuoja: meistras pazymejo, kad darbas atliktas. Kaip pavyko? Ivertinkite per puse minutes: ${link}`,
  },
  en: {
    subject: (code) => `How did it go? Rate your pro — ${code}`,
    hello: (name) => `Hello ${name},`,
    body: (who) =>
      `${who} marked the job as done. How did it go? A rating takes half a minute and helps other people in Vilnius choose.`,
    button: "Rate the pro",
    note: "If the job was not done or something went wrong, you can tell us on the same page.",
    sms: (link) =>
      `Atvaziuoja: your pro marked the job as done. How did it go? Rate it in half a minute: ${link}`,
  },
  ru: {
    subject: (code) => `Как всё прошло? Оцените мастера — ${code}`,
    hello: (name) => `Здравствуйте, ${name}!`,
    body: (who) =>
      `${who} отметил, что работа выполнена. Как всё прошло? Оценка займёт полминуты и поможет другим жителям Вильнюса с выбором.`,
    button: "Оценить мастера",
    note: "Если работа не выполнена или что-то пошло не так, сообщите нам на той же странице.",
    sms: (link) =>
      `Atvaziuoja: мастер отметил, что работа выполнена. Как всё прошло? Оцените: ${link}`,
  },
};

const fallbackWho: Record<CustomerLocale, string> = {
  lt: "Meistras",
  en: "Your pro",
  ru: "Мастер",
};

/** The email and SMS that ask the customer to rate a finished job. */
export function reviewRequestMessage(
  request: Pick<Request, "name" | "publicCode" | "locale" | "meistrasName">,
  link: string,
) {
  const locale = customerLocaleOf(request.locale);
  const t = reviewTexts[locale];
  const who = request.meistrasName?.trim() || fallbackWho[locale];
  return {
    subject: t.subject(request.publicCode),
    html: `<p>${t.hello(escapeHtml(request.name))}</p>
<p>${escapeHtml(t.body(who))}</p>
<p><a href="${link}"><strong>${t.button}</strong></a></p>
<p>${t.note}</p>
<p>Atvažiuoja.lt</p>`,
    sms: t.sms(link),
  };
}
