/**
 * Emails we send to fixers. The texts and the layout live here so every fixer
 * gets the same email, in the language they signed up in. Pure functions:
 * sending is done by src/lib/notifications.ts.
 */

export type ProEmailLocale = "lt" | "en" | "ru";

/** The fixer's language; anything unknown falls back to Lithuanian. */
export function proEmailLocale(locale: string | null | undefined) {
  return locale === "en" || locale === "ru" ? locale : "lt";
}

export function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const INK = "#17101f";
const LIME = "#d4ff3a";
const MUTED = "#6b6475";
const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * Mail apps offer to translate an email and then translate everything in it:
 * Gmail turned "Atvažiuoja.lt" into ".lt is coming" and "Julija" into "July".
 * Text wrapped here is marked as not to be translated. Trusted HTML in,
 * so escape anything that came from a person first.
 */
export function noTranslate(html: string) {
  return `<span translate="no" class="notranslate">${html}</span>`;
}

/** The brand as it is written inside email text: never translated. */
export const BRAND = noTranslate("Atvažiuoja.lt");

/** A person's name (or anything they typed), escaped and never translated. */
export function personName(name: string) {
  return noTranslate(escapeHtml(name));
}

/**
 * The header wordmark is a picture, because a translator cannot touch a
 * picture. With pictures switched off the alt text shows in the same style.
 */
const LOGO_URL = "https://atvaziuoja.lt/brand/atvaziuoja-email-logo.png";

const footer: Record<ProEmailLocale, string> = {
  lt: `${BRAND} · meistrai į namus Vilniuje`,
  en: `${BRAND} · home repair pros in Vilnius`,
  ru: `${BRAND} · мастера на дом в Вильнюсе`,
};

type Layout = {
  locale: ProEmailLocale;
  /** Shown by mail apps next to the subject. Trusted HTML, like the body. */
  preheader: string;
  /** Trusted HTML, like the body. */
  heading: string;
  /** Trusted HTML: callers escape anything that came from a person. */
  body: string;
  button?: { label: string; url: string };
  /** Small grey text under the button. */
  note?: string;
};

/**
 * One look for every fixer email: ink header with the wordmark, white card,
 * one lime button. Tables and inline styles only, and the wordmark is the
 * only picture, so it reads the same in Gmail, Outlook and on a phone with
 * pictures switched off.
 */
export function proEmailLayout(layout: Layout) {
  const { locale, preheader, heading, body, button, note } = layout;
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
</head>
<body style="margin:0;padding:0;background:#f4f2f6;font-family:${FONT};color:${INK}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2f6">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
<tr><td style="background:${INK};padding:18px 24px;font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff" translate="no" class="notranslate"><img src="${LOGO_URL}" width="125" alt="Atvažiuoja.lt" translate="no" class="notranslate" style="display:block;width:125px;height:auto;border:0;outline:none;line-height:32px;font-size:20px;font-weight:800;letter-spacing:-0.02em;color:#ffffff"></td></tr>
<tr><td style="padding:28px 24px 8px;font-size:16px;line-height:1.55">
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.25;letter-spacing:-0.01em">${heading}</h1>
${body}
${
  button
    ? `<p style="margin:24px 0 8px"><a href="${button.url}" style="display:inline-block;padding:14px 24px;background:${INK};color:${LIME};border-radius:12px;font-size:16px;font-weight:700;text-decoration:none">${escapeHtml(button.label)}</a></p>`
    : ""
}
${note ? `<p style="margin:12px 0 0;font-size:13px;line-height:1.5;color:${MUTED}">${note}</p>` : ""}
</td></tr>
<tr><td style="padding:20px 24px 24px;font-size:12px;color:${MUTED}">${footer[locale]}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** Where a fixer signs in later; a real link so it can be tapped. */
const SIGN_IN_LINK = `<a href="https://atvaziuoja.lt/paskyra" style="color:${INK};font-weight:600;text-decoration:underline" translate="no" class="notranslate">atvaziuoja.lt/paskyra</a>`;

const p = (html: string) => `<p style="margin:0 0 12px">${html}</p>`;

const firstName = (name: string) => personName(name.trim().split(/\s+/)[0]);

type Fixer = { name: string; locale?: string | null };

const welcomeText = {
  lt: {
    subject: "Sveiki prisijungę! Jūsų anketa gauta",
    preheader: "Jūsų anketa gauta. Štai kas bus toliau.",
    heading: (name: string) => `Sveiki, ${name}`,
    intro: "Ačiū, kad užsiregistravote. Jūsų anketa gauta.",
    jobs: "Kai klientas pateiks jums tinkamą užklausą, atsiųsime ją el. paštu. Atsakysite vienu paspaudimu, o imti kiekvieno darbo neprivalote.",
    waitlist:
      "Jūsų mieste darbų dar neturime, todėl įrašėme jus į laukiančiųjų sąrašą. Parašysime, kai tik pradėsime ten dirbti.",
    dashboard:
      "Jau dabar turite nemokamą paskyrą: kalendorių, klientus ir sąskaitas vienoje vietoje. Slaptažodžio nereikia.",
    button: "Atidaryti paskyrą",
    note: `Mygtukas veikia 7 dienas. Norėdami prisijungti vėliau, atidarykite ${SIGN_IN_LINK} ir įveskite savo el. paštą: atsiųsime naują prisijungimo nuorodą.`,
  },
  en: {
    subject: "Welcome! We have your details",
    preheader: "We have your details. Here is what happens next.",
    heading: (name: string) => `Welcome, ${name}`,
    intro: "Thanks for signing up. We have your details.",
    jobs: "When a customer sends a request that fits you, we email it to you. You answer in one tap, and you never have to take a job.",
    waitlist:
      "We have no jobs in your city yet, so you are on the waitlist. We will write as soon as we start there.",
    dashboard:
      "You already have a free dashboard: calendar, clients and invoices in one place. No password needed. For now it is in Lithuanian.",
    button: "Open my dashboard",
    note: `The button works for 7 days. To sign in later, open ${SIGN_IN_LINK} and enter your email: we send you a fresh sign-in link.`,
  },
  ru: {
    subject: "Добро пожаловать! Ваша анкета получена",
    preheader: "Анкета получена. Вот что будет дальше.",
    heading: (name: string) => `Здравствуйте, ${name}`,
    intro: "Спасибо за регистрацию. Ваша анкета получена.",
    jobs: "Когда клиент оставит подходящую вам заявку, мы пришлём её на email. Ответить можно одним нажатием, брать каждый заказ не нужно.",
    waitlist:
      "В вашем городе заказов пока нет, поэтому вы в списке ожидания. Напишем, как только начнём там работать.",
    dashboard:
      "У вас уже есть бесплатный рабочий кабинет: календарь, клиенты и счета в одном месте. Пароль не нужен. Пока кабинет на литовском языке.",
    button: "Открыть кабинет",
    note: `Кнопка действует 7 дней. Чтобы войти позже, откройте ${SIGN_IN_LINK} и введите свой email: мы пришлём новую ссылку для входа.`,
  },
} satisfies Record<ProEmailLocale, unknown>;

/** Sent once, right after a fixer signs up. The button signs them in. */
export function proWelcomeEmail(
  pro: Fixer,
  link: string,
  options: { waitlist?: boolean } = {},
) {
  const locale = proEmailLocale(pro.locale);
  const t = welcomeText[locale];
  return {
    subject: t.subject,
    html: proEmailLayout({
      locale,
      preheader: t.preheader,
      heading: t.heading(firstName(pro.name)),
      body: [t.intro, options.waitlist ? t.waitlist : t.jobs, t.dashboard]
        .map(p)
        .join("\n"),
      button: { label: t.button, url: link },
      note: t.note,
    }),
  };
}

const loginText = {
  lt: {
    subject: "Jūsų prisijungimo nuoroda",
    heading: "Prisijunkite vienu paspaudimu",
    body: "Paspauskite mygtuką ir atsidarys jūsų paskyra.",
    button: "Prisijungti prie paskyros",
    note: (minutes: number) =>
      `Nuoroda galioja ${minutes} minučių ir veikia vieną kartą. Jei prisijungimo neprašėte, šį laišką tiesiog ignoruokite.`,
  },
  en: {
    subject: "Your dashboard sign-in link",
    heading: "Sign in with one tap",
    body: "Press the button and your dashboard opens.",
    button: "Open my dashboard",
    note: (minutes: number) =>
      `The link works for ${minutes} minutes and only once. If you did not ask to sign in, just ignore this email.`,
  },
  ru: {
    subject: "Ссылка для входа в кабинет",
    heading: "Войдите одним нажатием",
    body: "Нажмите кнопку, и откроется ваш кабинет.",
    button: "Открыть кабинет",
    note: (minutes: number) =>
      `Ссылка действует ${minutes} минут и только один раз. Если вы не запрашивали вход, просто проигнорируйте это письмо.`,
  },
} satisfies Record<ProEmailLocale, unknown>;

/** The one-time sign-in link a fixer asks for on the login page. */
export function proLoginEmail(pro: Fixer, link: string, minutes: number) {
  const locale = proEmailLocale(pro.locale);
  const t = loginText[locale];
  return {
    subject: t.subject,
    html: proEmailLayout({
      locale,
      preheader: t.body,
      heading: t.heading,
      body: p(t.body),
      button: { label: t.button, url: link },
      note: t.note(minutes),
    }),
  };
}

export type ProOfferJob = {
  category: string;
  problems: string;
  description: string | null;
  summary?: string | null;
  facts?: { label: string; value: string }[];
  photos?: string[];
  area: string;
  when: string;
  urgent: boolean;
  price: string | null;
};

const offerText = {
  lt: {
    subject: (urgent: boolean) => (urgent ? "Skubus darbas" : "Naujas darbas"),
    heading: (name: string) => `${name}, ar imtumėte šį darbą?`,
    intro: `${BRAND} klientas ieško meistro.`,
    job: "Darbas",
    where: "Vieta",
    when: "Kada",
    price: "Klientui rodyta kaina",
    answers: "Kliento atsakymai:",
    says: (text: string) => `Klientas rašo: „${text}“`,
    photos: (count: number) =>
      `Klientas pridėjo nuotraukų (${count}). Jas rasite paspaudę mygtuką.`,
    button: "Peržiūrėti ir atsakyti",
    note: "Atsakyti užtrunka kelias sekundes, o savo kainą nurodote patys. Kliento adresą ir telefoną gausite, kai patvirtinsime vizitą. Jei darbas netinka, paspauskite „Netinka“ arba tiesiog ignoruokite laišką.",
  },
  en: {
    subject: (urgent: boolean) => (urgent ? "Urgent job" : "New job"),
    heading: (name: string) => `${name}, would you take this job?`,
    intro: `An ${BRAND} customer is looking for a pro.`,
    job: "Job",
    where: "Where",
    when: "When",
    price: "Price shown to customer",
    answers: "The customer's answers:",
    says: (text: string) => `The customer writes: “${text}”`,
    photos: (count: number) =>
      `The customer added photos (${count}). Press the button to see them.`,
    button: "View and answer",
    note: "Answering takes a few seconds, and you name your own price. You get the customer's address and phone once we confirm the visit. If the job does not fit, press “Netinka” or just ignore this email.",
  },
  ru: {
    subject: (urgent: boolean) => (urgent ? "Срочный заказ" : "Новый заказ"),
    heading: (name: string) => `${name}, возьмёте этот заказ?`,
    intro: `Клиент ${BRAND} ищет мастера.`,
    job: "Работа",
    where: "Где",
    when: "Когда",
    price: "Цена для клиента",
    answers: "Ответы клиента:",
    says: (text: string) => `Клиент пишет: «${text}»`,
    photos: (count: number) =>
      `Клиент добавил фото (${count}). Они откроются по кнопке.`,
    button: "Посмотреть и ответить",
    note: "Ответ займёт несколько секунд, свою цену вы называете сами. Адрес и телефон клиента вы получите, когда мы подтвердим визит. Если заказ не подходит, нажмите «Netinka» или просто проигнорируйте письмо.",
  },
} satisfies Record<ProEmailLocale, unknown>;

/** A customer request offered to a signed-up fixer; they answer by link. */
export function proOfferEmail(pro: Fixer, job: ProOfferJob, link: string) {
  const locale = proEmailLocale(pro.locale);
  const t = offerText[locale];
  const rows = [
    [
      t.job,
      escapeHtml([job.category, job.problems].filter(Boolean).join(": ")),
    ],
    [t.where, noTranslate(escapeHtml(job.area))],
    [t.when, escapeHtml(job.when)],
    job.price ? [t.price, escapeHtml(job.price)] : null,
  ].filter((row): row is string[] => Boolean(row));
  const facts = job.facts ?? [];
  const photoCount = job.photos?.length ?? 0;

  const body = [
    p(t.intro),
    `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 12px;border-collapse:collapse">
${rows
  .map(
    ([label, value]) =>
      `<tr><td style="padding:4px 14px 4px 0;color:${MUTED};vertical-align:top;white-space:nowrap">${label}</td><td style="padding:4px 0"><strong>${value}</strong></td></tr>`,
  )
  .join("\n")}
</table>`,
    job.summary ? p(escapeHtml(job.summary)) : "",
    facts.length
      ? `<p style="margin:0 0 4px;color:${MUTED}">${t.answers}</p>
<ul style="margin:0 0 12px;padding-left:18px">
${facts
  .map(
    (fact) =>
      `<li>${escapeHtml(fact.label)}: <strong>${escapeHtml(fact.value)}</strong></li>`,
  )
  .join("\n")}
</ul>`
      : "",
    job.description ? p(t.says(escapeHtml(job.description))) : "",
    photoCount ? p(t.photos(photoCount)) : "",
  ]
    .filter(Boolean)
    .join("\n");

  return {
    subject: `${t.subject(job.urgent)}: ${job.category}, ${job.area}`,
    html: proEmailLayout({
      locale,
      preheader: t.intro,
      heading: t.heading(firstName(pro.name)),
      body,
      button: { label: t.button, url: link },
      note: t.note,
    }),
  };
}

const jobConfirmedText = {
  lt: {
    subject: (code: string) => `Klientas sutiko: darbas jūsų (${code})`,
    heading: "Klientas sutiko, darbas jūsų",
    body: (job: string, when: string) =>
      `Klientas priėmė jūsų pasiūlymą: <strong>${job}</strong>, ${when}.`,
    next: "Adresą, kliento telefoną ir visas detales rasite savo paskyroje. Jei laikas dar nesuderintas, paskambinkite klientui ir susitarkite.",
    button: "Atidaryti darbą",
  },
  en: {
    subject: (code: string) =>
      `The customer agreed: the job is yours (${code})`,
    heading: "The customer agreed, the job is yours",
    body: (job: string, when: string) =>
      `The customer accepted your offer: <strong>${job}</strong>, ${when}.`,
    next: "The address, the customer's phone and all details are in your dashboard. If the time is not fixed yet, call the customer and agree on it.",
    button: "Open the job",
  },
  ru: {
    subject: (code: string) => `Клиент согласен: заказ ваш (${code})`,
    heading: "Клиент согласен, заказ ваш",
    body: (job: string, when: string) =>
      `Клиент принял ваше предложение: <strong>${job}</strong>, ${when}.`,
    next: "Адрес, телефон клиента и все детали находятся в вашем кабинете. Если время ещё не согласовано, позвоните клиенту и договоритесь.",
    button: "Открыть заказ",
  },
} satisfies Record<ProEmailLocale, unknown>;

/** Sent to the booked fixer when the visit is confirmed. */
export function proJobConfirmedEmail(
  pro: Fixer,
  job: { code: string; category: string; when: string },
  link: string,
) {
  const locale = proEmailLocale(pro.locale);
  const t = jobConfirmedText[locale];
  return {
    subject: t.subject(job.code),
    html: proEmailLayout({
      locale,
      preheader: t.heading,
      heading: t.heading,
      body:
        p(t.body(escapeHtml(job.category), escapeHtml(job.when))) + p(t.next),
      button: { label: t.button, url: link },
    }),
  };
}
