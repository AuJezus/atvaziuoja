import { canText, normalizePhone } from "@/lib/notifications-phone";
import { createHash } from "node:crypto";
import { nanoid } from "nanoid";
import { claimMark } from "@/lib/ops-marks";
import { recordSms, sentJustNow } from "@/lib/sms-history";
import { Resend } from "resend";
import {
  callSummary,
  type CallFollowUp,
  type CallResult,
} from "@/lib/ai-calls";
import twilio from "twilio";
import { countSentSms } from "@/lib/sms-allowance";
import {
  type GatewayReport,
  gatewayReportText,
  sendViaGateway,
  smsGatewayConfig,
  plainSms,
  smsParts,
  SMS_PRIORITY_CUSTOMER,
  SMS_PRIORITY_INVITE,
  SMS_PRIORITY_JOB,
  type SmsQueueOptions,
} from "@/lib/sms-gateway";
import type { Pro, Request } from "@/db/schema";
import {
  isWaitlistOnly,
  proAreaLabel,
  proAvailabilityLabel,
  proTradeLabel,
} from "@/config/pro-options";
import { getCategory, getProblemLabels, statusLabels } from "@/config/catalog";
import { getAppUrl, statusUrl } from "@/lib/app-url";
import {
  BRAND,
  personName,
  proJobConfirmedEmail,
  proLoginEmail,
  proOfferEmail,
  proWelcomeEmail,
  type ProOfferJob,
} from "@/lib/pro/emails";
import {
  customerOfferMessage,
  fixerSmsTime,
  proJobConfirmedSms,
  proOtherTimeSms,
  proReleasedSms,
  type ReleaseReason,
  type CustomerOffer,
} from "@/lib/pro/customer-offer-texts";
import { EMAIL_LINK_MINUTES } from "@/lib/pro/auth";
import {
  customerVisitChangeMessage,
  proVisitChangeAnswerSms,
} from "@/lib/pro/visit-change-texts";
import { proCloseoutSms, reviewRequestMessage } from "@/lib/closeout/texts";

type TelegramButton = { text: string; url: string };

/** Telegram rejects the whole message if a button URL is not public https. */
function usableButtons(buttons: TelegramButton[] | undefined) {
  return (buttons ?? []).filter((button) => button.url.startsWith("https://"));
}

async function sendTelegram(text: string, buttons?: TelegramButton[]) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.info("[telegram skipped]", text.slice(0, 120));
    return;
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true,
      ...(usableButtons(buttons).length
        ? {
            reply_markup: {
              // One button per row so each is a full-width tap target.
              inline_keyboard: usableButtons(buttons).map((button) => [button]),
            },
          }
        : {}),
    }),
  });

  if (!res.ok) {
    console.error("[telegram error]", await res.text());
  }
}

async function sendEmail(to: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    console.info("[email skipped]", subject, to);
    return false;
  }

  const resend = new Resend(apiKey);
  let error: { message?: string; name?: string } | null = null;
  try {
    ({ error } = await resend.emails.send({ from, to, subject, html }));
  } catch (thrown) {
    // The provider could not be reached at all: the same as a rejection.
    error = {
      message: thrown instanceof Error ? thrown.message : "unreachable",
    };
  }
  if (error) {
    console.error("[email error]", error);
    await alertEmailFailure(
      error.message || error.name || "unknown error",
      subject,
    );
  }
  return !error;
}

/** Reasons already reported by this server instance (when the mark fails). */
const reportedEmailFailures = new Set<string>();
/** The same rejection is reported again only after this long. */
const EMAIL_ALERT_EVERY_MS = 6 * 3_600_000;

/**
 * A rejected email is silent for the person waiting on it, so ops hear about
 * it on Telegram: once per reason every few hours across all server
 * instances, so a broken sender address does not turn into a message for
 * every request.
 */
async function alertEmailFailure(reason: string, subject: string) {
  const key = `email-fail:${createHash("sha256").update(reason).digest("hex").slice(0, 16)}`;
  try {
    if (!(await claimMark(key, EMAIL_ALERT_EVERY_MS))) return;
  } catch (markError) {
    console.error("[email alert mark failed]", markError);
    if (reportedEmailFailures.has(reason)) return;
    reportedEmailFailures.add(reason);
  }
  try {
    await sendTelegram(
      [
        `⚠️ Svetainės el. laiškas neišsiųstas. Resend atsakė: ${reason.slice(0, 300)}`,
        `Laiškas: ${subject.slice(0, 80)}`,
        "Kol nesutvarkyta, klientai ir meistrai laiškų negauna (SMS siunčiamos toliau).",
      ].join("\n"),
    );
  } catch (alertError) {
    console.error("[email alert failed]", alertError);
  }
}

/** A note for ops from the watchdog or a webhook; buttons open admin pages. */
export function sendOpsAlert(text: string, buttons?: TelegramButton[]) {
  return sendTelegram(text, buttons);
}

/** An admin page address for a Telegram button. */
export function adminLink(path = "") {
  return adminUrl(path);
}

export { normalizePhone };

/** The same text to the same number within this time is one text too many. */
const SAME_TEXT_MS = 5 * 60_000;

import { textsPaused } from "@/lib/sms-pause";

async function sendSms(
  to: string,
  body: string,
  queue: SmsQueueOptions = { priority: SMS_PRIORITY_CUSTOMER },
  /** A person asked for this very text: send it even if it just went out. */
  repeat = false,
) {
  const gateway = smsGatewayConfig();
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!gateway && (!sid || !token || !from)) {
    console.info("[sms skipped]", to, body.slice(0, 80));
    return false;
  }

  // The one switch for every text: nothing leaves while it is on.
  if (await textsPaused()) {
    console.info("[sms paused]", body.slice(0, 40));
    return false;
  }

  const destination = normalizePhone(to);
  if (!destination) {
    console.error("[sms error] invalid phone", to);
    return false;
  }
  // A text abroad is billed outside the SIM's plan: those customers get the
  // same news by email instead.
  if (!canText(destination)) {
    console.info("[sms skipped] number outside Lithuania");
    return false;
  }

  try {
    // The business phone's own SIM comes first: real number, no per-text bill.
    if (gateway) {
      const text = plainSms(body);
      const parts = smsParts(text);
      if (parts > 1)
        console.warn("[sms] text takes", parts, "parts:", text.length, "chars");
      // A text with its own id is guarded by that id; any other is dropped
      // when the very same words just went to the same number (a double
      // tap, a webhook delivered twice, two servers doing the same job).
      if (
        !queue.id &&
        !repeat &&
        (await sentJustNow(destination, text, SAME_TEXT_MS))
      ) {
        console.warn(
          "[sms] same text just sent, not repeated",
          text.slice(0, 40),
        );
        return true;
      }
      // Every text has an id of ours, so a failure report can be matched
      // to the number and the words it was for.
      const id = queue.id ?? `s-${nanoid(16)}`;
      await sendViaGateway(gateway, destination, text, { ...queue, id });
      await recordSms("out", destination, text, id);
      try {
        const warning = await countSentSms();
        if (warning) await sendTelegram(warning);
      } catch (countError) {
        console.error("[sms count failed]", countError);
      }
      return true;
    }
    await twilio(sid!, token!).messages.create({ from, to: destination, body });
    return true;
  } catch (error) {
    console.error("[sms error]", error);
    return false;
  }
}

/**
 * A one-off text written by a person (or the admin assistant on the owner's
 * word), sent from the business phone ahead of anything queued.
 */
export function sendManualSms(phone: string, text: string) {
  return sendSms(phone, text, { priority: SMS_PRIORITY_CUSTOMER }, true);
}

/**
 * A text that failed on the phone, sent once more under an id of its own
 * (`id`), so asking twice can never send it twice.
 */
export function resendFailedSms(phone: string, text: string, id: string) {
  return sendSms(phone, text, { priority: SMS_PRIORITY_CUSTOMER, id });
}

function requestSummary(request: Request) {
  const category = getCategory(request.category)?.label ?? request.category;
  const problems = getProblemLabels(request.category, request.problems).join(
    ", ",
  );
  return {
    category,
    problems,
    // Ops read Lithuanian; the customer gets the link in their own language.
    link: statusUrl(request.publicCode),
    customerLink: statusUrl(request.publicCode, request.locale),
  };
}

function adminUrl(path = "") {
  return `${getAppUrl()}/admin${path}`;
}

type CustomerLocale = "lt" | "en" | "ru";

function customerLocale(request: Request): CustomerLocale {
  return request.locale === "en" || request.locale === "ru"
    ? request.locale
    : "lt";
}

/**
 * Customer-facing email and SMS texts. Catalog labels and what ops type in
 * admin (role, arrival window, notes) are Lithuanian, so the en/ru texts
 * leave out the service line and the role.
 */
const customerTexts = {
  lt: {
    createdSubject: (code: string) => `Užklausa priimta — ${code}`,
    createdHtml: (
      r: Request,
      category: string,
      problems: string,
      link: string,
    ) =>
      `<p>Sveiki, ${personName(r.name)},</p>
       <p>Jūsų užklausa <strong>${r.publicCode}</strong> priimta. Ieškome meistro Vilniuje.</p>
       <p>Paslauga: ${category}<br/>Problema: ${problems}</p>
       <p>Statusą galite sekti čia: <a href="${link}">${link}</a></p>
       <p>${BRAND}</p>`,
    createdSms: (code: string, link: string) =>
      `Atvažiuoja: užklausa ${code} priimta. Stebėkite: ${link}`,
    confirmedSubject: (code: string) => `Užklausa patvirtinta — ${code}`,
    confirmedHtml: (
      r: Request,
      role: string,
      who: string,
      when: string,
      link: string,
      price: string,
    ) =>
      `<p>Sveiki, ${personName(r.name)},</p>
       <p>Jūsų užklausa <strong>${r.publicCode}</strong> patvirtinta.</p>
       <p><strong>${role} ${who}</strong> atvyks <strong>${when}</strong> adresu ${personName(`${r.address}, ${r.city}`)}.</p>
       ${r.meistrasPhone ? `<p>Meistro tel.: ${r.meistrasPhone}</p>` : ""}
       ${price}
       ${r.meistrasNote ? `<p>${r.meistrasNote}</p>` : ""}
       <p>Detalės: <a href="${link}">${link}</a></p>
       <p>${BRAND}</p>`,
    confirmedSms: (role: string, who: string, when: string, link: string) =>
      `Atvažiuoja: užklausa patvirtinta. ${role} ${who} atvyks ${when}. ${link}`,
    priceLabel: "Meistro kaina",
    fallbackWho: "meistras",
    fallbackWhen: "sutartu laiku",
    cancelledSubject: (code: string) => `Užklausa atšaukta — ${code}`,
    cancelledHtml: (r: Request, appUrl: string) =>
      `<p>Sveiki, ${personName(r.name)},</p>
       <p>Užklausa <strong>${r.publicCode}</strong> atšaukta${
         r.cancelReason ? ` (${r.cancelReason})` : ""
       }.</p>
       <p>Jei reikės pagalbos ateityje — kviečiame vėl: ${appUrl}</p>`,
    cancelledSms: (code: string) =>
      `Atvažiuoja: užklausa ${code} atšaukta. Statusas: ${statusLabels.cancelled}.`,
  },
  en: {
    createdSubject: (code: string) => `Request received — ${code}`,
    createdHtml: (
      r: Request,
      _category: string,
      _problems: string,
      link: string,
    ) =>
      `<p>Hello ${personName(r.name)},</p>
       <p>We have received your request <strong>${r.publicCode}</strong> and are looking for a pro in Vilnius.</p>
       <p>You can follow the status here: <a href="${link}">${link}</a></p>
       <p>${BRAND}</p>`,
    createdSms: (code: string, link: string) =>
      `Atvaziuoja: request ${code} received. Track it: ${link}`,
    confirmedSubject: (code: string) => `Request confirmed — ${code}`,
    confirmedHtml: (
      r: Request,
      _role: string,
      who: string,
      when: string,
      link: string,
      price: string,
    ) =>
      `<p>Hello ${personName(r.name)},</p>
       <p>Your request <strong>${r.publicCode}</strong> is confirmed.</p>
       <p>Your pro: <strong>${who}</strong><br/>Arrival: <strong>${when}</strong><br/>Address: ${personName(`${r.address}, ${r.city}`)}</p>
       ${r.meistrasPhone ? `<p>Pro's phone: ${r.meistrasPhone}</p>` : ""}
       ${price}
       ${r.meistrasNote ? `<p>${r.meistrasNote}</p>` : ""}
       <p>Details: <a href="${link}">${link}</a></p>
       <p>${BRAND}</p>`,
    confirmedSms: (_role: string, who: string, when: string, link: string) =>
      `Atvaziuoja: request confirmed. Pro: ${who}. Arrival: ${when}. ${link}`,
    priceLabel: "Pro's price",
    fallbackWho: "a pro",
    fallbackWhen: "at the agreed time",
    cancelledSubject: (code: string) => `Request cancelled — ${code}`,
    cancelledHtml: (r: Request, appUrl: string) =>
      `<p>Hello ${personName(r.name)},</p>
       <p>Request <strong>${r.publicCode}</strong> has been cancelled${
         r.cancelReason ? ` (${r.cancelReason})` : ""
       }.</p>
       <p>If you need help again, you are welcome back: ${appUrl}/en</p>`,
    cancelledSms: (code: string) =>
      `Atvaziuoja: request ${code} has been cancelled.`,
  },
  ru: {
    createdSubject: (code: string) => `Заявка принята — ${code}`,
    createdHtml: (
      r: Request,
      _category: string,
      _problems: string,
      link: string,
    ) =>
      `<p>Здравствуйте, ${personName(r.name)}!</p>
       <p>Ваша заявка <strong>${r.publicCode}</strong> принята. Ищем мастера в Вильнюсе.</p>
       <p>Статус можно отслеживать здесь: <a href="${link}">${link}</a></p>
       <p>${BRAND}</p>`,
    createdSms: (code: string, link: string) =>
      `Atvaziuoja: заявка ${code} принята. Статус: ${link}`,
    confirmedSubject: (code: string) => `Заявка подтверждена — ${code}`,
    confirmedHtml: (
      r: Request,
      _role: string,
      who: string,
      when: string,
      link: string,
      price: string,
    ) =>
      `<p>Здравствуйте, ${personName(r.name)}!</p>
       <p>Ваша заявка <strong>${r.publicCode}</strong> подтверждена.</p>
       <p>Мастер: <strong>${who}</strong><br/>Время приезда: <strong>${when}</strong><br/>Адрес: ${personName(`${r.address}, ${r.city}`)}</p>
       ${r.meistrasPhone ? `<p>Телефон мастера: ${r.meistrasPhone}</p>` : ""}
       ${price}
       ${r.meistrasNote ? `<p>${r.meistrasNote}</p>` : ""}
       <p>Подробности: <a href="${link}">${link}</a></p>
       <p>${BRAND}</p>`,
    confirmedSms: (_role: string, who: string, when: string, link: string) =>
      `Atvaziuoja: заявка подтверждена. Мастер: ${who}. Приезд: ${when}. ${link}`,
    priceLabel: "Цена мастера",
    fallbackWho: "мастер",
    fallbackWhen: "в согласованное время",
    cancelledSubject: (code: string) => `Заявка отменена — ${code}`,
    cancelledHtml: (r: Request, appUrl: string) =>
      `<p>Здравствуйте, ${personName(r.name)}!</p>
       <p>Заявка <strong>${r.publicCode}</strong> отменена${
         r.cancelReason ? ` (${r.cancelReason})` : ""
       }.</p>
       <p>Если помощь понадобится снова, будем рады: ${appUrl}/ru</p>`,
    cancelledSms: (code: string) => `Atvaziuoja: заявка ${code} отменена.`,
  },
} as const;

/** Customer-facing receipt; goes out immediately on submit. */
export async function notifyRequestCreated(request: Request) {
  const { category, problems, customerLink } = requestSummary(request);
  const texts = customerTexts[customerLocale(request)];

  await Promise.all([
    sendEmail(
      request.email,
      texts.createdSubject(request.publicCode),
      texts.createdHtml(request, category, problems, customerLink),
    ),
    sendSms(request.phone, texts.createdSms(request.publicCode, customerLink)),
  ]);
}

const priorityMarks = {
  urgent: "🔴 Skubu",
  normal: "🟡 Įprasta",
  low: "⚪ Neskubu",
};

/**
 * Ops alert, sent once the admin AI has looked at the request, so the message
 * already says what to do and the buttons open the matching admin screen.
 */
export async function notifyOpsRequestCreated(request: Request) {
  const { category, problems } = requestSummary(request);
  const triage = request.aiTriage;

  await sendTelegram(
    [
      triage?.spamLikely
        ? "🚫 Nauja užklausa (panašu į šlamštą)"
        : "🆕 Nauja užklausa",
      `${request.publicCode} · ${category} · ${triage ? priorityMarks[triage.priority] : request.urgency}`,
      `Problema: ${problems}`,
      `Adresas: ${request.address}, ${request.city}`,
      `Laikas: ${request.preferredDate ?? "—"} ${request.preferredTimeWindow ?? ""}`.trim(),
      `Kontaktas: ${request.name}, ${request.phone}`,
      request.locale !== "lt" ? `Kliento kalba: ${request.locale}` : null,
      request.source ? `Šaltinis: ${request.source}` : null,
      triage ? `\n🤖 ${triage.summary}` : null,
      triage?.missing.length ? `Trūksta: ${triage.missing.join("; ")}` : null,
      triage ? `Kitas žingsnis: ${triage.nextStep}` : null,
      request.replyDraft
        ? `\nAtsakymo juodraštis:\n${request.replyDraft}`
        : null,
    ]
      .filter(Boolean)
      .join("\n"),
    [
      {
        text: "✉️ Peržiūrėti ir išsiųsti atsakymą",
        url: adminUrl(`/${request.id}#reply`),
      },
      { text: "🧰 Parinkti meistrą", url: adminUrl(`/${request.id}#confirm`) },
      { text: "📋 Visos laukiančios", url: adminUrl() },
    ],
  );
}

const replySubjects = {
  lt: "Dėl jūsų užklausos",
  en: "About your request",
  ru: "По вашей заявке",
};

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** A free-text message from the admin; SMS only when asked, as it is billable. */
export async function sendCustomerReply(
  request: Request,
  text: string,
  options: { sms: boolean },
) {
  const { link } = requestSummary(request);
  const locale =
    request.locale === "en" || request.locale === "ru" ? request.locale : "lt";
  const html = escapeHtml(text)
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replace(/\n/g, "<br/>")}</p>`)
    .join("");

  const [email, sms] = await Promise.all([
    sendEmail(
      request.email,
      `${replySubjects[locale]} ${request.publicCode}`,
      `${html}<p><a href="${link}">${link}</a></p>`,
    ),
    options.sms ? sendSms(request.phone, text) : Promise.resolve(false),
  ]);

  return { email, sms };
}

/** Morning summary of everything still waiting on the admin. */
export async function notifyOpsDigest(lines: string[], total: number) {
  await sendTelegram([`☀️ Laukia jūsų: ${total}`, ...lines].join("\n"), [
    { text: "📋 Atidaryti sąrašą", url: adminUrl() },
  ]);
}

/** `quote` is the booked fixer's own price, when they gave one. */
export async function notifyVisitConfirmed(
  request: Request,
  quote: string | null = null,
) {
  const { category, customerLink } = requestSummary(request);
  const texts = customerTexts[customerLocale(request)];
  const role = request.meistrasRole || category;
  const when = request.arrivalWindow ?? texts.fallbackWhen;
  const who = request.meistrasName ?? texts.fallbackWho;
  const priceHtml = quote
    ? `<p>${texts.priceLabel}: <strong>${escapeHtml(quote)}</strong></p>`
    : "";
  // A long free-text price would add a paid SMS part; the link shows it anyway.
  const priceSms =
    quote && quote.length <= 24 ? ` ${texts.priceLabel}: ${quote}.` : "";

  await Promise.all([
    sendEmail(
      request.email,
      texts.confirmedSubject(request.publicCode),
      texts.confirmedHtml(
        request,
        role,
        request.meistrasName
          ? personName(request.meistrasName)
          : texts.fallbackWho,
        when,
        customerLink,
        priceHtml,
      ),
    ),
    sendSms(
      request.phone,
      texts
        .confirmedSms(role, who, when, customerLink)
        .replace(` ${customerLink}`, `${priceSms} ${customerLink}`),
    ),
  ]);
}

export async function notifyCancelled(
  request: Request,
  by: "customer" | "admin",
) {
  const { link } = requestSummary(request);
  const texts = customerTexts[customerLocale(request)];

  await Promise.all([
    sendTelegram(
      [
        "❌ Užklausa atšaukta",
        `Kodas: ${request.publicCode}`,
        `Kas: ${by === "customer" ? "klientas" : "admin"}`,
        request.cancelReason ? `Priežastis: ${request.cancelReason}` : null,
        link,
      ]
        .filter(Boolean)
        .join("\n"),
    ),
    sendEmail(
      request.email,
      texts.cancelledSubject(request.publicCode),
      texts.cancelledHtml(request, getAppUrl()),
    ),
    sendSms(request.phone, texts.cancelledSms(request.publicCode)),
  ]);
}

/** Ops alert only — the pro gets their confirmation on the page itself. */
export async function notifyProSignup(pro: Pro, kind: "new" | "updated") {
  await sendTelegram(
    [
      kind === "new"
        ? "🧰 Naujas meistras užsiregistravo"
        : "🔁 Meistras atnaujino anketą",
      `Vardas: ${pro.name}`,
      `Tel.: ${pro.phone}`,
      pro.email ? `El. paštas: ${pro.email}` : null,
      `Specializacija: ${pro.trades.map(proTradeLabel).join(", ")}`,
      `Rajonai: ${pro.areas.map(proAreaLabel).join(", ")}${
        isWaitlistOnly(pro.areas) ? " (ne Vilnius – laukiančiųjų sąrašas)" : ""
      }`,
      `Užimtumas: ${pro.availability.map(proAvailabilityLabel).join(", ")}`,
      pro.note ? `Pastaba: ${pro.note}` : null,
      `Kalba: ${pro.locale}`,
      `${getAppUrl()}/admin/pros/${pro.id}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

/**
 * Sent once when a fixer signs up: what happens next and a button that opens
 * their dashboard signed in. Returns false when there is nobody to email.
 */
export async function notifyProWelcome(pro: Pro, link: string) {
  if (!pro.email) return false;
  const { subject, html } = proWelcomeEmail(pro, link, {
    waitlist: isWaitlistOnly(pro.areas),
  });
  if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== "production") {
    console.info("[pro welcome link]", pro.email, link);
  }
  return sendEmail(pro.email, subject, html);
}

/** One-time sign-in link for the pro dashboard. */
export async function notifyProLoginLink(
  pro: Pro,
  email: string,
  link: string,
) {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    // Local development has no mail provider: the link is the only way in.
    if (process.env.NODE_ENV !== "production") {
      console.info("[pro login link]", email, link);
    } else {
      console.error("[pro login link] email is not configured");
    }
    return;
  }
  const { subject, html } = proLoginEmail(pro, link, EMAIL_LINK_MINUTES);
  await sendEmail(email, subject, html);
}

/** A new customer request offered to a signed-up fixer; they answer by link. */
export async function notifyProOffer(pro: Pro, job: ProOfferJob, link: string) {
  if (!pro.email) return false;
  const { subject, html } = proOfferEmail(pro, job, link);
  return sendEmail(pro.email, subject, html);
}

/**
 * The sign-in link by SMS, for a fixer who joined by answering a texted
 * offer and has no email on file. One plain segment.
 */
export function sendProLoginSms(phone: string, link: string) {
  return sendSms(
    phone,
    `Atvaziuoja.lt: prisijungimo nuoroda (galioja ${EMAIL_LINK_MINUTES} min.): ${link.replace(/^https?:\/\//, "")}`,
    { priority: SMS_PRIORITY_JOB },
  );
}

/** A job offer texted to a fixer who has not signed up. */
export function sendLeadOfferSms(
  phone: string,
  text: string,
  sendAt?: Date,
  id?: string,
) {
  return sendSms(phone, text, { priority: SMS_PRIORITY_JOB, sendAt, id });
}

/** The one-off "join us" text to a fixer found in public listings. */
export function sendLeadInviteSms(phone: string, text: string, sendAt?: Date) {
  return sendSms(phone, text, { priority: SMS_PRIORITY_INVITE, sendAt });
}

/** Ops note after the daily round of invitation texts. */
export async function notifyOpsLeadInvites(sent: number, left: number) {
  await sendTelegram(
    `📲 Kvietimai meistrams: išsiųsta ${sent} SMS, dar laukia ${left}`,
  );
}

/** A text that arrived on the business phone, passed on to ops. */
export async function notifyOpsInboundSms(
  sender: string,
  message: string,
  who: string | null,
  stopped: boolean,
  answered: string | null = null,
  reading: { kind: string; draft: string | null; by: string } | null = null,
) {
  const answers: Record<string, string> = {
    "offer-link":
      "↩️ Atsakyta SMS: paprašyta paspausti darbo nuorodą (nuoroda išsiųsta dar kartą).",
    "signup-link": "↩️ Atsakyta SMS: išsiųsta registracijos nuoroda.",
    already: "↩️ Nuoroda jam jau buvo pakartota, antrą kartą nesiunčiame.",
    declined: "↩️ Pasiūlymas pažymėtas kaip atmestas. SMS atgal nesiųsta.",
    "send-failed":
      "⚠️ Norėta išsiųsti nuorodą dar kartą, bet SMS neišėjo. Parašykite jam patys.",
    "nothing-to-answer":
      "ℹ️ Nėra atviro pasiūlymo šiam meistrui, nuoroda nesiųsta.",
    "closeout-done":
      "🏁 Tai atsakymas į klausimą, ar darbas atliktas: pažymėjome atliktą.",
    "closeout-no":
      "⚠️ Tai atsakymas į klausimą, ar darbas atliktas: NEATLIKTAS.",
    "closeout-unclear":
      "❓ Šio meistro klausėme, ar darbas atliktas, bet atsakymo nesupratome. Pažymėkite užklausos puslapyje patys.",
  };
  const kinds: Record<string, string> = {
    yes: "✅ sutinka",
    no: "❌ atsisako",
    question: "❓ klausia",
    stop: "⛔ prašo neberašyti",
    other: "🤷 neaišku",
  };
  await sendTelegram(
    [
      `💬 SMS nuo ${sender}${who ? ` (${who})` : ""}`,
      message.slice(0, 600),
      reading
        ? `Vertinimas: ${kinds[reading.kind] ?? reading.kind}${reading.by === "ai" ? " (AI)" : " (pagal žodžius)"}`
        : null,
      stopped ? "⛔ Paprašė neberašyti: daugiau SMS negaus." : null,
      reading?.draft
        ? `✍️ Siūlomas atsakymas (neišsiųstas, parašykite patys iš telefono):\n${reading.draft}`
        : null,
      answered ? (answers[answered] ?? null) : null,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

/** What the phone did with the last day's texts. */
export async function notifyOpsSmsStatus(
  report: GatewayReport,
  now: Date,
  hours: number,
) {
  await sendTelegram(gatewayReportText(report, now, hours));
}

/** What the AI learned on a call it answered, passed on to ops. */
export async function notifyOpsAiCall(
  result: CallResult,
  followUp: CallFollowUp = null,
) {
  await sendTelegram(callSummary(result, followUp));
}

/** A caller asked the assistant for something only a person may decide. */
export async function notifyOpsCallRequest(
  caller: string | null,
  topic: string,
  message: string,
) {
  await sendTelegram(
    `📞➡️ Skambinusiojo prašymas (${topic})${caller ? ` nuo ${caller}` : ""}:\n${message}`,
  );
}

/** After a call the assistant answered: the caller's link to their form. */
export function sendCallFollowUpSms(phone: string, text: string) {
  return sendSms(phone, text, { priority: SMS_PRIORITY_CUSTOMER });
}

/** Ops note that a request went out to unsigned fixers by SMS. */
export async function notifyOpsLeadOffers(request: Request, count: number) {
  const { category } = requestSummary(request);
  await sendTelegram(
    `📲 ${request.publicCode} (${category}): SMS pasiūlymas išsiųstas ${count} meistrams`,
  );
}

/** Ops alert when a fixer answers an offer. */
export async function notifyOpsOfferAnswer(
  pro: Pro,
  request: Request,
  accepted: boolean,
  quote: string | null = null,
) {
  const { category } = requestSummary(request);
  await sendTelegram(
    [
      accepted
        ? `✅ ${pro.name} nori darbo ${request.publicCode}`
        : `➖ ${pro.name} atsisakė darbo ${request.publicCode}`,
      `${category} · ${pro.phone}`,
      accepted ? `Meistro kaina: ${quote ?? "nenurodė"}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    accepted
      ? [
          {
            text: "🧰 Patvirtinti vizitą",
            url: adminUrl(`/${request.id}#confirm`),
          },
        ]
      : undefined,
  );
}

/**
 * Passes one fixer's offer on to the customer, who answers on their status
 * page. SMS only when asked: a customer with several offers gets one text.
 */
export async function notifyCustomerOffer(
  request: Request,
  offer: CustomerOffer,
  options: { sms: boolean; another?: boolean },
) {
  const { customerLink } = requestSummary(request);
  const message = customerOfferMessage(
    request,
    offer,
    customerLink,
    options.another,
  );
  const [email, sms] = await Promise.all([
    sendEmail(request.email, message.subject, message.html),
    options.sms ? sendSms(request.phone, message.sms) : Promise.resolve(false),
  ]);
  return { email, sms };
}

/**
 * Tells the booked fixer the job is theirs, by text and by email when we
 * have one. `when` is Lithuanian, as fixers read it; `link` opens the job.
 */
export async function notifyProJobConfirmed(
  pro: Pro,
  request: Request,
  when: string,
  link: string,
) {
  const { category } = requestSummary(request);
  const mail = proJobConfirmedEmail(
    pro,
    { code: request.publicCode, category, when },
    link,
  );
  const [sms, email] = await Promise.all([
    sendSms(pro.phone, proJobConfirmedSms(when, link), {
      priority: SMS_PRIORITY_JOB,
      sendAt: fixerSmsTime(Date.now()),
    }),
    pro.email
      ? sendEmail(pro.email, mail.subject, mail.html)
      : Promise.resolve(false),
  ]);
  return { sms, email };
}

/**
 * Tells a fixer who said yes that the job is not theirs after all. `id`
 * names this one text, so the caller can see it already went out.
 */
export function notifyProReleased(
  pro: Pro,
  reason: ReleaseReason,
  job: { name: string; trade: string },
  when: string | null,
  id: string,
) {
  return sendSms(pro.phone, proReleasedSms(reason, job.name, job.trade, when), {
    priority: SMS_PRIORITY_JOB,
    sendAt: fixerSmsTime(Date.now()),
    id,
  });
}

/** Ops note that fixers who said yes were told the job is gone. */
export async function notifyOpsFixersReleased(
  request: Request,
  reason: ReleaseReason,
  names: string[],
) {
  const why =
    reason === "taken"
      ? "klientas pasirinko kitą meistrą"
      : reason === "declined"
        ? "klientas nepasirinko jo pasiūlymo"
        : "užklausa atšaukta";
  await sendTelegram(
    `📭 ${request.publicCode}: ${names.join(", ")} gavo SMS, kad darbas ne jų (${why}).`,
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}`) }],
  );
}

/** Asks a fixer to pick a new hour after the customer asked for another time. */
export function notifyProOtherTime(pro: Pro, when: string, link: string) {
  return sendSms(pro.phone, proOtherTimeSms(when, link), {
    priority: SMS_PRIORITY_JOB,
    sendAt: fixerSmsTime(Date.now()),
  });
}

/** Ops note that the customer asked for another time. */
export async function notifyOpsOtherTime(
  request: Request,
  when: string,
  fixers: string[],
  texted: number,
) {
  await sendTelegram(
    [
      `🕒 ${request.publicCode}: klientas prašo kito laiko`,
      `Naujas pageidavimas: ${when}`,
      `Meistrai: ${fixers.join(", ") || "nėra"} (SMS: ${texted})`,
      "Meistras pasirenka naują valandą savo pasiūlymo puslapyje.",
    ].join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}`) }],
  );
}

/** Ops note that a fixer's offer went to the customer. */
export async function notifyOpsCustomerOffer(
  pro: Pro,
  request: Request,
  quote: string | null,
  sent: { email: boolean; sms: boolean },
) {
  const channels = [sent.sms ? "SMS" : null, sent.email ? "el. paštu" : null]
    .filter(Boolean)
    .join(" ir ");
  await sendTelegram(
    [
      `📨 ${request.publicCode}: ${pro.name} pasiūlymas ${channels ? `išsiųstas klientui (${channels})` : "rodomas klientui, bet žinutė neišsiųsta"}`,
      `Kaina: ${quote ?? "nenurodyta"}`,
      "Klientas patvirtina savo užklausos puslapyje.",
    ].join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}`) }],
  );
}

/** Ops alert when the customer answers a fixer's offer. */
export async function notifyOpsCustomerAnswer(
  pro: Pro,
  request: Request,
  accepted: boolean,
  quote: string | null,
  told: { sms: boolean; email: boolean } | null,
) {
  const fixerTold = told
    ? told.sms || told.email
      ? `Meistrui pranešta (${[told.sms ? "SMS" : null, told.email ? "el. paštu" : null].filter(Boolean).join(" ir ")}).`
      : `⚠️ Meistrui pranešti nepavyko: paskambinkite ${pro.phone}.`
    : null;
  await sendTelegram(
    [
      accepted
        ? `🤝 Klientas sutiko: ${request.publicCode} atiteko ${pro.name}`
        : `🙅 Klientas atsisakė ${pro.name} pasiūlymo (${request.publicCode})`,
      `Kaina: ${quote ?? "nenurodyta"}`,
      accepted ? fixerTold : "Užklausa toliau laukia meistro.",
    ]
      .filter(Boolean)
      .join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}`) }],
  );
}

/** Ops note when the invitation round is held back because texts failed. */
export async function notifyOpsInvitesHeld(failed: number, reason?: string) {
  await sendTelegram(
    `⚠️ Kvietimai meistrams šiandien nesiunčiami: telefonas neišsiuntė ${failed} SMS${reason ? ` (${reason})` : ""}. Patikrinkite SIM sąskaitą.`,
  );
}

/** Ops note after job texts the phone failed to send were sent again. */
export async function notifyOpsSmsRetried(count: number) {
  await sendTelegram(
    `🔁 Pakartotinai siunčiami ${count} SMS meistrams, kurių telefonas neišsiuntė.`,
  );
}

/** Asks the booked fixer by text whether the job is done. */
export function notifyProCloseoutAsk(pro: Pro, code: string, link: string) {
  // The reminder a day later says the same words on purpose; the closeout
  // service itself decides when an ask is due.
  return sendSms(
    pro.phone,
    proCloseoutSms(code, link),
    { priority: SMS_PRIORITY_JOB, sendAt: fixerSmsTime(Date.now()) },
    true,
  );
}

/**
 * Asks the customer to rate a finished job: email, and a text that waits
 * for the morning when the job is closed late in the evening.
 */
export async function notifyCustomerReviewRequest(request: Request) {
  const { customerLink } = requestSummary(request);
  const message = reviewRequestMessage(request, customerLink);
  const [email, sms] = await Promise.all([
    sendEmail(request.email, message.subject, message.html),
    sendSms(request.phone, message.sms, {
      priority: SMS_PRIORITY_CUSTOMER,
      sendAt: fixerSmsTime(Date.now()),
    }),
  ]);
  return { email, sms };
}

const viaLabels = {
  link: "nuoroda",
  sms: "SMS atsakymu",
  dashboard: "paskyroje",
  admin: "admin",
} as const;

function channelsLt(sent: { email: boolean; sms: boolean }) {
  return [sent.sms ? "SMS" : null, sent.email ? "el. paštu" : null]
    .filter(Boolean)
    .join(" ir ");
}

/** Ops note that fixers were asked whether their jobs are done. */
export async function notifyOpsCloseoutAsked(
  asked: { code: string; fixer: string; reminder: boolean }[],
) {
  if (asked.length === 0) return;
  await sendTelegram(
    [
      `❓ Paklausėme meistrų, ar darbai atlikti (${asked.length})`,
      ...asked.map(
        (entry) =>
          `• ${entry.code}: ${entry.fixer}${entry.reminder ? " (priminimas)" : ""}`,
      ),
    ].join("\n"),
  );
}

/** Ops note that a job was closed as done, and whether a review was asked. */
export async function notifyOpsJobDone(
  request: Request,
  info: {
    price: number | null;
    via: keyof typeof viaLabels;
    review: { email: boolean; sms: boolean } | "off" | "already";
  },
) {
  const review =
    info.review === "off"
      ? "Atsiliepimo neprašėme."
      : info.review === "already"
        ? null
        : channelsLt(info.review)
          ? `Kliento paprašėme atsiliepimo (${channelsLt(info.review)}).`
          : "⚠️ Atsiliepimo prašymo išsiųsti nepavyko.";
  await sendTelegram(
    [
      `🏁 ${request.publicCode}: darbas atliktas (${request.meistrasName ?? "meistras"}, ${viaLabels[info.via]})`,
      `Galutinė kaina: ${info.price !== null ? `${info.price} €` : "nenurodyta"}`,
      review,
    ]
      .filter(Boolean)
      .join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}`) }],
  );
}

/** Ops alert that a confirmed visit did not end in a finished job. */
export async function notifyOpsJobNotDone(
  request: Request,
  fixer: string,
  what:
    | { kind: "fixer_no_show" }
    | { kind: "customer_cancelled" }
    | { kind: "moved"; day: string }
    | { kind: "sms_no" },
) {
  const lines = {
    fixer_no_show: [
      `🚨 ${request.publicCode}: ${fixer} neatvyko pas klientą`,
      "Užklausa grąžinta į meistro paiešką. Klientui nepranešta: susisiekite su juo.",
    ],
    customer_cancelled: [
      `↩️ ${request.publicCode}: ${fixer} sako, kad klientas atšaukė arba jo nebuvo`,
      "Užklausa uždaryta kaip atšaukta. Klientui nieko nesiuntėme.",
    ],
    moved: [
      `📅 ${request.publicCode}: ${fixer} sako, kad darbas perkeltas arba dar nebaigtas`,
      `Nauja data: ${what.kind === "moved" ? what.day : ""}. Po jos paklausime dar kartą.`,
    ],
    sms_no: [
      `⚠️ ${request.publicCode}: ${fixer} SMS atsakė, kad darbas NEATLIKTAS`,
      "Priežasties nežinome: paskambinkite meistrui arba klientui.",
    ],
  }[what.kind];
  await sendTelegram(
    [...lines, `Klientas: ${request.name}, ${request.phone}`].join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}`) }],
  );
}

/** Ops note with every new customer review; low ratings stand out. */
export async function notifyOpsReview(
  request: Request,
  review: { rating: number; text: string | null; authorName: string },
) {
  await sendTelegram(
    [
      `${review.rating <= 2 ? "🚨" : "⭐"} Naujas atsiliepimas ${request.publicCode}: ${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}`,
      `${review.authorName} apie ${request.meistrasName ?? "meistrą"}`,
      review.text ? `„${review.text.slice(0, 600)}“` : "Be teksto.",
      "Atsiliepimas jau rodomas svetainėje. Paslėpti galima užklausos puslapyje.",
    ].join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}#closeout`) }],
  );
}

/** Ops alert when the customer says the fixer did not come or did not finish. */
export async function notifyOpsCustomerReport(
  request: Request,
  kind: "no_show" | "not_done",
) {
  await sendTelegram(
    [
      `🚨 ${request.publicCode}: klientas praneša, kad ${kind === "no_show" ? "meistras neatvyko" : "darbas neatliktas"}`,
      `Meistras: ${request.meistrasName ?? "?"}${request.meistrasPhone ? `, ${request.meistrasPhone}` : ""}`,
      `Klientas: ${request.name}, ${request.phone}`,
    ].join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}#closeout`) }],
  );
}

/** Asks the customer to agree to the time the booked fixer proposes. */
export async function notifyCustomerVisitChange(
  request: Request,
  change: { who: string; when: string; was: string | null },
) {
  const { customerLink } = requestSummary(request);
  const message = customerVisitChangeMessage(request, change, customerLink);
  const [email, sms] = await Promise.all([
    sendEmail(request.email, message.subject, message.html),
    sendSms(request.phone, message.sms),
  ]);
  return { email, sms };
}

/** Texts the fixer the customer's answer to their new time. */
export function notifyProVisitChangeAnswer(
  pro: Pro,
  agreed: boolean,
  code: string,
  when: string | null,
) {
  return sendSms(pro.phone, proVisitChangeAnswerSms(agreed, code, when), {
    priority: SMS_PRIORITY_JOB,
    sendAt: fixerSmsTime(Date.now()),
  });
}

/** Ops note for each step of a fixer's wish to move a visit. */
export async function notifyOpsVisitChange(
  request: Request,
  fixer: string,
  step:
    | { kind: "asked"; when: string; told: { email: boolean; sms: boolean } }
    | { kind: "agreed"; when: string }
    | { kind: "refused"; when: string },
) {
  const lines =
    step.kind === "asked"
      ? [
          `🕒 ${request.publicCode}: ${fixer} prašo perkelti vizitą`,
          `Naujas laikas: ${step.when}. Dabar: ${request.arrivalWindow ?? "?"}`,
          step.told.email || step.told.sms
            ? `Klientui nusiųsta: ${[step.told.sms ? "SMS" : "", step.told.email ? "el. laiškas" : ""].filter(Boolean).join(", ")}. Laukiame jo atsakymo.`
            : "⚠️ Klientui NEPRANEŠTA (nei SMS, nei laiškas): susisiekite su juo.",
        ]
      : step.kind === "agreed"
        ? [
            `✅ ${request.publicCode}: klientas sutiko perkelti vizitą`,
            `Naujas laikas: ${step.when}. Meistras: ${fixer}`,
          ]
        : [
            `⚠️ ${request.publicCode}: klientas NESUTIKO perkelti vizito`,
            `${fixer} siūlė: ${step.when}. Vizitas lieka: ${request.arrivalWindow ?? "?"}`,
            "Jei meistras tuo laiku negali, reikia ieškoti kito arba tartis.",
          ];
  await sendTelegram(
    [...lines, `Klientas: ${request.name}, ${request.phone}`].join("\n"),
    [{ text: "📋 Užklausa", url: adminUrl(`/${request.id}`) }],
  );
}
