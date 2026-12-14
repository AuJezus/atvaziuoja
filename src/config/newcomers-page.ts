import type { Locale } from "@/i18n/routing";

/**
 * Copy for the "book in English / Russian" landing page. Every claim here
 * must match what the product does today: the form and interview run in the
 * visitor's language, the pro gets a Lithuanian brief, and customer messages
 * go out in the language the request was made in. We do NOT promise that the
 * pro speaks the customer's language.
 */
export type NewcomersCopy = {
  metaTitle: string;
  metaDescription: string;
  breadcrumb: string;
  title: string;
  lead: string;
  cta: string;
  ctaNote: string;
  pointsTitle: string;
  points: { title: string; text: string }[];
  servicesTitle: string;
  faqTitle: string;
  faq: { question: string; answer: string }[];
};

export const newcomersCopy: Record<Locale, NewcomersCopy> = {
  en: {
    metaTitle: "Handyman, plumber or electrician in Vilnius — book in English",
    metaDescription:
      "Book a plumber, electrician or handyman in Vilnius in English. Describe the problem, we brief a local pro in Lithuanian and confirm by SMS and email in English.",
    breadcrumb: "In English",
    title: "Book a handyman in Vilnius in English",
    lead: "Plumber, electrician, furniture assembly or small repairs. Describe the problem in English and we arrange a local pro. No Lithuanian needed.",
    cta: "Describe the problem",
    ctaNote: "The request is free. You only pay the pro for the work.",
    pointsTitle: "How the language part works",
    points: [
      {
        title: "You describe it in English",
        text: "The request form and its follow-up questions are in English. Add photos if words are hard to find.",
      },
      {
        title: "The pro gets a Lithuanian brief",
        text: "Your answers become a clear job description in Lithuanian, so the pro knows what is wrong and what to bring before arriving.",
      },
      {
        title: "You get updates in English",
        text: "We confirm by SMS and email who is coming and when. You can check or cancel the request anytime on its status page.",
      },
    ],
    servicesTitle: "What you can book",
    faqTitle: "Common questions",
    faq: [
      {
        question: "Will the pro speak English?",
        answer:
          "Some do and some do not, and we cannot promise it for every job. The pro arrives with a written brief of your problem, so there is usually little left to explain. If you need someone who speaks English on site, say so in the note and we will look for one.",
      },
      {
        question: "How much does it cost?",
        answer:
          "Sending a request is free. You see a price estimate before you submit, and you pay the pro directly for the work.",
      },
      {
        question: "Where do you work?",
        answer: "In the city of Vilnius.",
      },
      {
        question: "Can I cancel?",
        answer: "Yes, anytime from the status page of your request.",
      },
    ],
  },
  ru: {
    metaTitle: "Мастер, сантехник или электрик в Вильнюсе — заявка на русском",
    metaDescription:
      "Вызовите сантехника, электрика или мастера в Вильнюсе на русском языке. Опишите проблему, мы передадим её мастеру на литовском и подтвердим по SMS и email на русском.",
    breadcrumb: "На русском",
    title: "Мастер в Вильнюсе: заявка на русском",
    lead: "Сантехник, электрик, сборка мебели или мелкий ремонт. Опишите проблему на русском, и мы найдём местного мастера. Литовский не нужен.",
    cta: "Описать проблему",
    ctaNote: "Заявка бесплатна. Вы платите только мастеру за работу.",
    pointsTitle: "Как решается вопрос языка",
    points: [
      {
        title: "Вы описываете проблему на русском",
        text: "Форма заявки и уточняющие вопросы на русском. Если сложно объяснить словами, добавьте фото.",
      },
      {
        title: "Мастер получает описание на литовском",
        text: "Из ваших ответов составляется понятное описание работы на литовском, поэтому мастер заранее знает, что случилось и что взять с собой.",
      },
      {
        title: "Вы получаете сообщения на русском",
        text: "Мы подтверждаем по SMS и email, кто приедет и когда. Проверить или отменить заявку можно в любой момент на странице статуса.",
      },
    ],
    servicesTitle: "Что можно заказать",
    faqTitle: "Частые вопросы",
    faq: [
      {
        question: "Мастер будет говорить по-русски?",
        answer:
          "Кто-то говорит, кто-то нет, и обещать это для каждого заказа мы не можем. Мастер приезжает с письменным описанием проблемы, поэтому объяснять обычно почти ничего не нужно. Если вам важно, чтобы мастер говорил по-русски, напишите об этом в примечании, и мы постараемся найти такого.",
      },
      {
        question: "Сколько это стоит?",
        answer:
          "Отправить заявку можно бесплатно. Примерную цену вы видите до отправки, а за работу платите напрямую мастеру.",
      },
      {
        question: "Где вы работаете?",
        answer: "В городе Вильнюсе.",
      },
      {
        question: "Можно ли отменить заявку?",
        answer: "Да, в любой момент на странице статуса заявки.",
      },
    ],
  },
  lt: {
    metaTitle: "Meistras Vilniuje nekalbantiems lietuviškai",
    metaDescription:
      "Nuomininkas, kolega ar svečias nekalba lietuviškai? Užklausą meistrui Vilniuje galima pateikti anglų arba rusų kalba, o meistras gauna aprašymą lietuviškai.",
    breadcrumb: "Nekalbantiems lietuviškai",
    title: "Meistras Vilniuje nekalbantiems lietuviškai",
    lead: "Jūsų nuomininkas, kolega ar svečias nekalba lietuviškai? Užklausą santechnikui, elektrikui ar meistrui galima pateikti anglų arba rusų kalba.",
    cta: "Pateikti užklausą",
    ctaNote: "Užklausa nemokama. Mokate tik meistrui už darbą.",
    pointsTitle: "Kaip tai veikia",
    points: [
      {
        title: "Klientas rašo savo kalba",
        text: "Užklausos forma ir patikslinantys klausimai veikia lietuvių, anglų ir rusų kalbomis. Kalbą galima pakeisti puslapio viršuje.",
      },
      {
        title: "Meistras gauna aprašymą lietuviškai",
        text: "Iš atsakymų parengiamas aiškus darbo aprašymas lietuvių kalba, todėl meistras iš anksto žino, kas nutiko ir ką pasiimti.",
      },
      {
        title: "Pranešimai kliento kalba",
        text: "SMS ir el. paštu patvirtiname, kas ir kada atvyks. Užklausą bet kada galima patikrinti ar atšaukti būsenos puslapyje.",
      },
    ],
    servicesTitle: "Ką galima užsakyti",
    faqTitle: "Dažni klausimai",
    faq: [
      {
        question: "Ar meistras kalbės angliškai arba rusiškai?",
        answer:
          "Vieni kalba, kiti ne, todėl kiekvienam užsakymui to pažadėti negalime. Meistras atvyksta turėdamas raštišką problemos aprašymą, tad aiškintis dažniausiai beveik nereikia. Jei svarbu, kad meistras kalbėtų kliento kalba, parašykite tai pastaboje ir paieškosime tokio.",
      },
      {
        question: "Kiek tai kainuoja?",
        answer:
          "Užklausa nemokama. Preliminarią kainą matote prieš pateikdami, o už darbą mokate tiesiogiai meistrui.",
      },
      {
        question: "Kur dirbate?",
        answer: "Vilniaus mieste.",
      },
      {
        question: "Ar galima atšaukti?",
        answer: "Taip, bet kada užklausos būsenos puslapyje.",
      },
    ],
  },
};
