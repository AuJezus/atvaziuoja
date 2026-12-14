import { Resend } from "resend";
import twilio from "twilio";
import type { Pro, Request } from "@/db/schema";
import {
  proAreaLabel,
  proAvailabilityLabel,
  proTradeLabel,
} from "@/config/pro-options";
import { getCategory, getProblemLabels, statusLabels } from "@/config/catalog";
import { getAppUrl, statusUrl } from "@/lib/app-url";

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
  const { error } = await resend.emails.send({ from, to, subject, html });
  if (error) console.error("[email error]", error);
  return !error;
}

/** Twilio expects E.164, e.g. +37061234567 */
function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("8") && digits.length === 9) {
    return `+370${digits.slice(1)}`;
  }
  if (digits.startsWith("0") && digits.length === 9) {
    return `+370${digits.slice(1)}`;
  }
  return `+${digits}`;
}

async function sendSms(to: string, body: string) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    console.info("[sms skipped]", to, body.slice(0, 80));
    return false;
  }

  const destination = normalizePhone(to);
  if (!destination) {
    console.error("[sms error] invalid phone", to);
    return false;
  }

  const client = twilio(sid, token);
  try {
    await client.messages.create({ from, to: destination, body });
    return true;
  } catch (error) {
    console.error("[sms error]", error);
    return false;
  }
}

function requestSummary(request: Request) {
  const category = getCategory(request.category)?.label ?? request.category;
  const problems = getProblemLabels(request.category, request.problems).join(
    ", ",
  );
  return { category, problems, link: statusUrl(request.publicCode) };
}

function adminUrl(path = "") {
  return `${getAppUrl()}/admin${path}`;
}

/** Customer-facing receipt; goes out immediately on submit. */
export async function notifyRequestCreated(request: Request) {
  const { category, problems, link } = requestSummary(request);

  await Promise.all([
    sendEmail(
      request.email,
      `Užklausa priimta — ${request.publicCode}`,
      `<p>Sveiki, ${request.name},</p>
       <p>Jūsų užklausa <strong>${request.publicCode}</strong> priimta. Ieškome meistro Vilniuje.</p>
       <p>Paslauga: ${category}<br/>Problema: ${problems}</p>
       <p>Statusą galite sekti čia: <a href="${link}">${link}</a></p>
       <p>Atvažiuoja.lt</p>`,
    ),
    sendSms(
      request.phone,
      `Atvažiuoja: užklausa ${request.publicCode} priimta. Stebėkite: ${link}`,
    ),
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

export async function notifyVisitConfirmed(request: Request) {
  const { category, link } = requestSummary(request);
  const role = request.meistrasRole || category;
  const when = request.arrivalWindow ?? "sutartu laiku";
  const who = request.meistrasName ?? "meistras";

  await Promise.all([
    sendEmail(
      request.email,
      `Užklausa patvirtinta — ${request.publicCode}`,
      `<p>Sveiki, ${request.name},</p>
       <p>Jūsų užklausa <strong>${request.publicCode}</strong> patvirtinta.</p>
       <p><strong>${role} ${who}</strong> atvyks <strong>${when}</strong> adresu ${request.address}, ${request.city}.</p>
       ${request.meistrasPhone ? `<p>Meistro tel.: ${request.meistrasPhone}</p>` : ""}
       ${request.meistrasNote ? `<p>${request.meistrasNote}</p>` : ""}
       <p>Detalės: <a href="${link}">${link}</a></p>
       <p>Atvažiuoja.lt</p>`,
    ),
    sendSms(
      request.phone,
      `Atvažiuoja: užklausa patvirtinta. ${role} ${who} atvyks ${when}. ${link}`,
    ),
  ]);
}

export async function notifyCancelled(
  request: Request,
  by: "customer" | "admin",
) {
  const { link } = requestSummary(request);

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
      `Užklausa atšaukta — ${request.publicCode}`,
      `<p>Sveiki, ${request.name},</p>
       <p>Užklausa <strong>${request.publicCode}</strong> atšaukta${
         request.cancelReason ? ` (${request.cancelReason})` : ""
       }.</p>
       <p>Jei reikės pagalbos ateityje — kviečiame vėl: ${getAppUrl()}</p>`,
    ),
    sendSms(
      request.phone,
      `Atvažiuoja: užklausa ${request.publicCode} atšaukta. Statusas: ${statusLabels.cancelled}.`,
    ),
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
      `Rajonai: ${pro.areas.map(proAreaLabel).join(", ")}`,
      `Užimtumas: ${pro.availability.map(proAvailabilityLabel).join(", ")}`,
      pro.note ? `Pastaba: ${pro.note}` : null,
      `Kalba: ${pro.locale}`,
      `${getAppUrl()}/admin/pros/${pro.id}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );
}

/** One-time sign-in link for the pro dashboard. */
export async function notifyProLoginLink(pro: Pro, email: string, link: string) {
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    // Local development has no mail provider: the link is the only way in.
    if (process.env.NODE_ENV !== "production") {
      console.info("[pro login link]", email, link);
    } else {
      console.error("[pro login link] email is not configured");
    }
    return;
  }
  await sendEmail(
    email,
    "Prisijungimas prie Atvažiuoja darbastalio",
    `<p>Sveiki, ${escapeHtml(pro.name)},</p>
<p>Paspauskite nuorodą ir prisijunkite prie savo darbastalio. Nuoroda galioja 30 minučių ir veikia vieną kartą.</p>
<p><a href="${link}">Prisijungti prie darbastalio</a></p>
<p>Jei prisijungimo neprašėte, šį laišką tiesiog ignoruokite.</p>`,
  );
}
