import { timeWindows } from "@/config/catalog";
import type { Request } from "@/db/schema";
import {
  addDays,
  dayKey,
  isDayKey,
  isTimeValue,
  timeValue,
  vilniusToMs,
} from "@/lib/pro/time";

/**
 * The words a customer reads when a fixer's offer is passed on to them, and
 * the text the fixer gets once the customer says yes. Pure functions:
 * sending is done by src/lib/notifications.ts.
 */

export type CustomerLocale = "lt" | "en" | "ru";

export function customerLocaleOf(locale: string | null | undefined) {
  return locale === "en" || locale === "ru" ? locale : "lt";
}

const dateLocales: Record<CustomerLocale, string> = {
  lt: "lt-LT",
  en: "en-GB",
  ru: "ru-RU",
};

const timeToAgree: Record<CustomerLocale, string> = {
  lt: "laiką suderinsite su meistru",
  en: "time to be agreed with the pro",
  ru: "время согласуете с мастером",
};

type WhenSource = Pick<
  Request,
  "preferredDate" | "preferredTimeWindow" | "timeFrom" | "timeTo"
>;

/** The hours the customer asked for, or null when any time suits them. */
function wishedHours(request: WhenSource) {
  if (request.preferredTimeWindow === "betkada") return null;
  if (isTimeValue(request.timeFrom) && isTimeValue(request.timeTo)) {
    return `${request.timeFrom}–${request.timeTo}`;
  }
  const window = timeWindows.find(
    (entry) => entry.id === request.preferredTimeWindow,
  );
  return window?.from ? `${window.from}–${window.to}` : null;
}

/**
 * The visit time shown to the customer with an offer, in their language:
 * the day and hours they asked for. It becomes the arrival window when they
 * accept, so it never promises more than they asked.
 */
export function visitWhen(request: WhenSource, locale: CustomerLocale) {
  const hours = wishedHours(request) ?? timeToAgree[locale];
  if (!isDayKey(request.preferredDate)) return hours;
  const [year, month, day] = request.preferredDate.split("-").map(Number);
  const date = new Intl.DateTimeFormat(dateLocales[locale], {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(Date.UTC(year, month - 1, day)));
  return `${date}, ${hours}`;
}

export type CustomerOffer = {
  /** The fixer's name as the customer sees it. */
  who: string;
  when: string;
  /** The fixer's own price; null when they will say it on site. */
  quote: string | null;
};

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const texts = {
  lt: {
    subject: (code: string) => `Radome meistrą — ${code}`,
    hello: (name: string) => `Sveiki, ${name},`,
    found: (code: string) =>
      `Radome meistrą jūsų užklausai <strong>${code}</strong>.`,
    who: "Meistras",
    when: "Laikas",
    price: "Kaina",
    noPrice: "sutarsite su meistru prieš pradedant darbą",
    button: "Peržiūrėti pasiūlymą ir patvirtinti",
    note: "Kol nepatvirtinsite, vizitas neužsakytas. Jei pasiūlymas netinka, tame pačiame puslapyje galite jo atsisakyti ir ieškosime toliau.",
    sms: (price: string, link: string) =>
      `Atvažiuoja: radome meistrą jūsų užklausai.${price} Patvirtinkite: ${link}`,
  },
  en: {
    subject: (code: string) => `A pro is ready for your request — ${code}`,
    hello: (name: string) => `Hello ${name},`,
    found: (code: string) =>
      `We found a pro for your request <strong>${code}</strong>.`,
    who: "Pro",
    when: "When",
    price: "Price",
    noPrice: "to be agreed with the pro before the work starts",
    button: "See the offer and confirm",
    note: "Nothing is booked until you confirm. If the offer does not suit you, you can decline it on the same page and we will keep looking.",
    sms: (price: string, link: string) =>
      `Atvaziuoja: a pro is ready for your request.${price} Please confirm here: ${link}`,
  },
  ru: {
    subject: (code: string) => `Мы нашли мастера — ${code}`,
    hello: (name: string) => `Здравствуйте, ${name}!`,
    found: (code: string) =>
      `Мы нашли мастера для вашей заявки <strong>${code}</strong>.`,
    who: "Мастер",
    when: "Время",
    price: "Цена",
    noPrice: "согласуете с мастером до начала работ",
    button: "Посмотреть предложение и подтвердить",
    note: "Пока вы не подтвердите, визит не забронирован. Если предложение не подходит, откажитесь от него на той же странице, и мы продолжим поиск.",
    sms: (price: string, link: string) =>
      `Atvaziuoja: мы нашли мастера для вашей заявки.${price} Подтвердите: ${link}`,
  },
} as const;

/** A long free-text price would add a paid SMS part; the link shows it. */
const SMS_PRICE_MAX = 24;

/** The email and SMS that pass one fixer's offer on to the customer. */
export function customerOfferMessage(
  request: Pick<Request, "name" | "publicCode" | "locale">,
  offer: CustomerOffer,
  link: string,
) {
  const t = texts[customerLocaleOf(request.locale)];
  const price =
    offer.quote && offer.quote.length <= SMS_PRICE_MAX
      ? ` ${t.price}: ${offer.quote}.`
      : "";
  return {
    subject: t.subject(request.publicCode),
    html: `<p>${t.hello(escapeHtml(request.name))}</p>
<p>${t.found(request.publicCode)}</p>
<p>${t.who}: <strong>${escapeHtml(offer.who)}</strong><br/>${t.when}: <strong>${escapeHtml(offer.when)}</strong><br/>${t.price}: <strong>${escapeHtml(offer.quote ?? t.noPrice)}</strong></p>
<p><a href="${link}"><strong>${t.button}</strong></a></p>
<p>${t.note}</p>
<p>Atvažiuoja.lt</p>`,
    sms: t.sms(price, link),
  };
}

/** One SMS segment is 160 plain characters. */
const SMS_SEGMENT = 160;

function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/€/g, "EUR")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The text a fixer gets when the job is theirs: one plain segment, with the
 * link that opens the job (address, customer's phone) in their account.
 */
export function proJobConfirmedSms(when: string, link: string) {
  const head = "Atvaziuoja.lt: klientas sutiko, darbas jusu.";
  const tail = ` Adresas ir kliento tel.: ${link.replace(/^https?:\/\//, "")}`;
  const room = SMS_SEGMENT - head.length - tail.length - 2;
  const time = plain(when);
  return `${head}${time && time.length <= room ? ` ${time}.` : ""}${tail}`;
}

/** Fixers are not texted at night: a late yes reaches them in the morning. */
const QUIET_FROM = "21:00";
const QUIET_UNTIL = "08:00";

/** When to send a fixer's text: undefined means now. */
export function fixerSmsTime(now: number) {
  const time = timeValue(now);
  const today = dayKey(now);
  if (time < QUIET_UNTIL) return new Date(vilniusToMs(today, QUIET_UNTIL));
  if (time >= QUIET_FROM) {
    return new Date(vilniusToMs(addDays(today, 1), QUIET_UNTIL));
  }
  return undefined;
}
