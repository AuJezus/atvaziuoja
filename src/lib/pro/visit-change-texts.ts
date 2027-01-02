import type { Request } from "@/db/schema";
import { BRAND, personName } from "@/lib/pro/emails";
import {
  customerLocaleOf,
  visitWhen,
  type CustomerLocale,
} from "@/lib/pro/customer-offer-texts";

/**
 * The words for a booked fixer's wish to move a visit: what the customer
 * reads when asked to agree, and what the fixer is texted with the answer.
 * Pure functions: sending is done by src/lib/notifications.ts.
 */

/** The proposed time in words, in the reader's language. */
export function visitChangeWhen(
  day: string,
  time: string,
  locale: CustomerLocale,
) {
  return visitWhen(
    {
      preferredDate: day,
      preferredTimeWindow: null,
      timeFrom: null,
      timeTo: null,
    },
    locale,
    time,
  );
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const texts = {
  lt: {
    subject: (code: string) => `Meistras prašo perkelti vizitą — ${code}`,
    hello: (name: string) => `Sveiki, ${name},`,
    body: (who: string, code: string) =>
      `Meistras ${who} prašo perkelti užsakymo <strong>${code}</strong> vizitą.`,
    was: "Sutartas laikas",
    now: "Siūlomas laikas",
    button: "Sutikti arba atsisakyti",
    note: "Kol nesutiksite, vizitas lieka sutartu laiku.",
    sms: (when: string, link: string) =>
      `Atvažiuoja: meistras prašo perkelti vizitą į ${when}. Sutikite arba atsisakykite: ${link}`,
  },
  en: {
    subject: (code: string) => `Your pro asks to move the visit — ${code}`,
    hello: (name: string) => `Hello ${name},`,
    body: (who: string, code: string) =>
      `${who} asks to move the visit for your request <strong>${code}</strong>.`,
    was: "Agreed time",
    now: "Proposed time",
    button: "Agree or refuse",
    note: "Until you agree, the visit stays at the agreed time.",
    sms: (when: string, link: string) =>
      `Atvaziuoja: your pro asks to move the visit to ${when}. Agree or refuse here: ${link}`,
  },
  ru: {
    subject: (code: string) => `Мастер просит перенести визит — ${code}`,
    hello: (name: string) => `Здравствуйте, ${name}!`,
    body: (who: string, code: string) =>
      `Мастер ${who} просит перенести визит по заявке <strong>${code}</strong>.`,
    was: "Согласованное время",
    now: "Предлагаемое время",
    button: "Согласиться или отказаться",
    note: "Пока вы не согласитесь, визит остаётся в согласованное время.",
    sms: (when: string, link: string) =>
      `Atvaziuoja: мастер просит перенести визит на ${when}. Ответьте здесь: ${link}`,
  },
} as const;

/** The email and SMS asking the customer to agree to the fixer's new time. */
export function customerVisitChangeMessage(
  request: Pick<Request, "name" | "publicCode" | "locale">,
  change: { who: string; when: string; was: string | null },
  link: string,
) {
  const t = texts[customerLocaleOf(request.locale)];
  return {
    subject: t.subject(request.publicCode),
    html: `<p>${t.hello(personName(request.name))}</p>
<p>${t.body(escapeHtml(personName(change.who)), request.publicCode)}</p>
<p>${change.was ? `${t.was}: ${escapeHtml(change.was)}<br/>` : ""}${t.now}: <strong>${escapeHtml(change.when)}</strong></p>
<p><a href="${link}"><strong>${t.button}</strong></a></p>
<p>${t.note}</p>
<p>${BRAND}</p>`,
    sms: t.sms(change.when, link),
  };
}

/** One SMS segment is 160 plain characters. */
const SMS_SEGMENT = 160;

function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The text the fixer gets with the customer's answer: the visit is moved, or
 * it stays where it was. `when` is the time that now holds, in Lithuanian.
 */
export function proVisitChangeAnswerSms(
  agreed: boolean,
  code: string,
  when: string | null,
) {
  const time = when ? plain(when) : "";
  const full = agreed
    ? `Atvaziuoja.lt: klientas sutiko. Darbas ${code} perkeltas${time ? `: ${time}` : ""}.`
    : `Atvaziuoja.lt: klientas nesutiko. Darbas ${code} lieka${time ? `: ${time}` : " sutartu laiku"}. Negalite atvykti? Atsakykite i sia SMS.`;
  if (full.length <= SMS_SEGMENT) return full;
  return agreed
    ? `Atvaziuoja.lt: klientas sutiko, darbas ${code} perkeltas. Laikas jusu paskyroje.`
    : `Atvaziuoja.lt: klientas nesutiko, darbas ${code} lieka sutartu laiku. Negalite atvykti? Atsakykite i sia SMS.`;
}
