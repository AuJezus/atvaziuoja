import { timeWindows } from "@/config/catalog";
import type { Request } from "@/db/schema";
import { BRAND, personName } from "@/lib/pro/emails";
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

const about: Record<CustomerLocale, string> = {
  lt: "apie",
  en: "around",
  ru: "около",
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
 * The visit time shown to the customer with an offer, in their language.
 * With the hour the fixer picked (`at`) it is that hour on the wished day;
 * without it, the day and hours the customer asked for. It becomes the
 * arrival window when they accept.
 */
export function visitWhen(
  request: WhenSource,
  locale: CustomerLocale,
  at?: string | null,
) {
  const hours = isTimeValue(at)
    ? `${about[locale]} ${at}`
    : (wishedHours(request) ?? timeToAgree[locale]);
  const day = wishedDay(request, locale);
  return day ? `${day}, ${hours}` : hours;
}

/** The wished hours as a range, where "any time" is the whole range. */
function wishRange(request: WhenSource) {
  const window = timeWindows.find(
    (entry) => entry.id === request.preferredTimeWindow,
  );
  return (
    wishedHours(request) ??
    (isTimeValue(request.timeFrom) && isTimeValue(request.timeTo)
      ? `${request.timeFrom}–${request.timeTo}`
      : window?.from
        ? `${window.from}–${window.to}`
        : `${DAY_FROM}–${DAY_TO}`)
  );
}

/** The wished day in words ("Wednesday 23 December"), or null without one. */
function wishedDay(request: WhenSource, locale: CustomerLocale) {
  if (!isDayKey(request.preferredDate)) return null;
  const [year, month, day] = request.preferredDate.split("-").map(Number);
  return new Intl.DateTimeFormat(dateLocales[locale], {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/**
 * The customer's wish as the fixer reads it: the day and the hours, where
 * "any time" is the whole day's range instead of "to be agreed".
 */
export function visitWishLt(request: WhenSource) {
  const hours = wishRange(request);
  const day = wishedDay(request, "lt");
  return day ? `${day}, ${hours}` : hours;
}

/** The earliest and latest arrival a fixer can pick when nothing is wished. */
const DAY_FROM = "07:00";
const DAY_TO = "20:00";

function minutes(time: string) {
  const [hours, mins] = time.split(":").map(Number);
  return hours * 60 + mins;
}

/**
 * The arrival hours a fixer chooses from when saying yes: every half hour
 * inside the hours the customer asked for, so the customer is offered a
 * real time instead of "to be agreed".
 */
export function arrivalTimes(request: WhenSource) {
  const window = timeWindows.find(
    (entry) => entry.id === request.preferredTimeWindow,
  );
  const wished =
    isTimeValue(request.timeFrom) && isTimeValue(request.timeTo)
      ? { from: request.timeFrom, to: request.timeTo }
      : window?.from
        ? { from: window.from, to: window.to }
        : null;
  const from = minutes(wished?.from ?? DAY_FROM);
  const to = minutes(wished?.to ?? DAY_TO);
  const first = Math.ceil(from / 30) * 30;
  // The fixer arrives inside the window, so its last half hour is left out.
  const last = Math.max(first, to - 30);
  const times: string[] = [];
  for (let at = first; at <= last; at += 30) {
    times.push(
      `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`,
    );
  }
  return times;
}

/**
 * Every hour a fixer may offer: the customer's wish is the suggestion, but
 * a fixer who can only come at another hour says so and the customer decides.
 */
export function allArrivalTimes() {
  return arrivalTimes({
    preferredDate: null,
    preferredTimeWindow: null,
    timeFrom: DAY_FROM,
    timeTo: "20:30",
  });
}

/** The arrival hour from the fixer's form, or null when it is not a time. */
export function cleanArrivalTime(value: unknown) {
  return typeof value === "string" && allArrivalTimes().includes(value)
    ? value
    : null;
}

/**
 * The hours the customer asked for when the offered arrival is outside
 * them, so the offer can say so; null when it fits or no hour is set.
 */
export function outsideWish(request: WhenSource, visitWindow: string | null) {
  const at = arrivalTimeOf(visitWindow);
  if (!at || arrivalTimes(request).includes(at)) return null;
  return wishRange(request);
}

/** The first clock time in an arrival window ("around 10:00" gives 10:00). */
export function arrivalTimeOf(text: string | null | undefined) {
  const found = text?.match(/(?<!\d)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
  return found ? `${found[1].padStart(2, "0")}:${found[2]}` : null;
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
    anotherSubject: (code: string) => `Dar vienas meistro pasiūlymas — ${code}`,
    anotherFound: (code: string) =>
      `Jūsų užklausai <strong>${code}</strong> atsiliepė dar vienas meistras. Galite palyginti pasiūlymus ir pasirinkti jums tinkamiausią.`,
    anotherButton: "Palyginti pasiūlymus ir pasirinkti",
    anotherSms: (price: string, link: string) =>
      `Atvažiuoja: atsiliepė dar vienas meistras.${price} Palyginkite pasiūlymus ir pasirinkite: ${link}`,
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
    anotherSubject: (code: string) => `Another pro's offer — ${code}`,
    anotherFound: (code: string) =>
      `One more pro can take your request <strong>${code}</strong>. You can compare the offers and pick the one that suits you best.`,
    anotherButton: "Compare the offers and choose",
    anotherSms: (price: string, link: string) =>
      `Atvaziuoja: one more pro can take your job.${price} Compare the offers and choose: ${link}`,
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
    anotherSubject: (code: string) => `Ещё одно предложение мастера — ${code}`,
    anotherFound: (code: string) =>
      `На вашу заявку <strong>${code}</strong> откликнулся ещё один мастер. Сравните предложения и выберите подходящее.`,
    anotherButton: "Сравнить предложения и выбрать",
    anotherSms: (price: string, link: string) =>
      `Atvaziuoja: откликнулся ещё один мастер.${price} Сравните и выберите: ${link}`,
  },
} as const;

/** A long free-text price would add a paid SMS part; the link shows it. */
const SMS_PRICE_MAX = 24;

/**
 * The email and SMS that pass one fixer's offer on to the customer.
 * `another` is for a customer who already has an offer: the words say one
 * more fixer answered, so the second text does not read like a repeat.
 */
export function customerOfferMessage(
  request: Pick<Request, "name" | "publicCode" | "locale">,
  offer: CustomerOffer,
  link: string,
  another = false,
) {
  const t = texts[customerLocaleOf(request.locale)];
  const price =
    offer.quote && offer.quote.length <= SMS_PRICE_MAX
      ? ` ${t.price}: ${offer.quote}.`
      : "";
  return {
    subject: another
      ? t.anotherSubject(request.publicCode)
      : t.subject(request.publicCode),
    html: `<p>${t.hello(personName(request.name))}</p>
<p>${another ? t.anotherFound(request.publicCode) : t.found(request.publicCode)}</p>
<p>${t.who}: <strong>${personName(offer.who)}</strong><br/>${t.when}: <strong>${escapeHtml(offer.when)}</strong><br/>${t.price}: <strong>${escapeHtml(offer.quote ?? t.noPrice)}</strong></p>
<p><a href="${link}"><strong>${another ? t.anotherButton : t.button}</strong></a></p>
<p>${t.note}</p>
<p>${BRAND}</p>`,
    sms: another ? t.anotherSms(price, link) : t.sms(price, link),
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

/**
 * The text a fixer gets when the customer asks for another time: one plain
 * segment with the new wish and the link where they pick an hour.
 */
export function proOtherTimeSms(when: string, link: string) {
  const head = "Atvaziuoja.lt: klientas praso kito laiko";
  const tail = ` Pasirinkite: ${link.replace(/^https?:\/\//, "")}`;
  const room = SMS_SEGMENT - head.length - tail.length - 3;
  const time = plain(when);
  return `${head}${time && time.length <= room ? `: ${time}.` : "."}${tail}`;
}

/** Why a fixer who said yes is not getting the job after all. */
export type ReleaseReason =
  /** The customer booked another fixer. */
  | "taken"
  /** The customer said no to this fixer's offer. */
  | "declined"
  /** The request was cancelled before anyone was booked. */
  | "cancelled"
  /** The request was cancelled and this fixer was the one booked. */
  | "visitCancelled";

const THANKS = " Aciu, kad atsiliepete - kita darba atsiusime, kai tik bus.";

/**
 * The text a fixer gets when a job they said yes to is not theirs: one plain
 * segment that names the job, so they stop holding the time for it. `job`
 * is the kind of work, `trade` its shorter name for when `job` does not
 * fit; `when` is the booked time of a cancelled visit.
 */
export function proReleasedSms(
  reason: ReleaseReason,
  job: string,
  trade: string,
  when?: string | null,
) {
  const build = (name: string) => {
    const about = name ? ` "${name}"` : "";
    if (reason === "taken")
      return `Atvaziuoja.lt: darbui${about} klientas si karta pasirinko kita meistra.${THANKS}`;
    if (reason === "declined")
      return `Atvaziuoja.lt: klientas si karta nepasirinko jusu pasiulymo darbui${about}.${THANKS}`;
    if (reason === "cancelled")
      return `Atvaziuoja.lt: klientas atsauke uzklausa${about}, sis darbas nebeaktualus.${THANKS}`;
    return `Atvaziuoja.lt: klientas atsauke vizita${name ? ` (${name})` : ""}, vaziuoti nereikia. Atsiprasome - kita darba atsiusime, kai tik bus.`;
  };
  const time = reason === "visitCancelled" && when ? plain(when) : "";
  // The fullest name that still fits one segment; none at all if need be.
  const names = time
    ? [`${plain(job)}, ${time}`, `${plain(trade)}, ${time}`, time]
    : [plain(job), plain(trade)];
  for (const name of names) {
    const text = build(name);
    if (name && text.length <= SMS_SEGMENT) return text;
  }
  return build("");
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
