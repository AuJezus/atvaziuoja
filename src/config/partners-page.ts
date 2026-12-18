import type { Locale } from "@/i18n/routing";

/**
 * Copy for the partner page: companies in Vilnius that keep running into
 * small home jobs for their tenants or buyers (rental managers, agencies,
 * furniture and appliance shops, designers, relocation firms).
 *
 * Every claim must match what the product does today: the request is free,
 * the customer pays the pro directly, there is no partner fee or commission,
 * and anyone can fill the form on someone else's behalf. We do NOT promise a
 * response time, a guaranteed pro, or company invoicing by us.
 */
export const PARTNER_EMAIL = "labas@atvaziuoja.lt";

export type PartnersCopy = {
  metaTitle: string;
  metaDescription: string;
  breadcrumb: string;
  title: string;
  lead: string;
  cta: string;
  ctaNote: string;
  contactCta: string;
  contactSubject: string;
  whoTitle: string;
  who: { title: string; text: string }[];
  howTitle: string;
  how: { title: string; text: string }[];
  servicesTitle: string;
  faqTitle: string;
  faq: { question: string; answer: string }[];
  contactTitle: string;
  contactText: string;
};

export const partnersCopy: Record<Locale, PartnersCopy> = {
  lt: {
    metaTitle: "Meistrai nuomojamiems butams ir verslo klientams Vilniuje",
    metaDescription:
      "Nuomos administratoriams, NT agentūroms ir parduotuvėms Vilniuje: vienas kontaktas smulkiems remonto, surinkimo ir pajungimo darbams. Užklausa nemokama.",
    breadcrumb: "Partneriams",
    title: "Meistras jūsų nuomininkams ir klientams Vilniuje",
    lead: "Administruojate butus, parduodate baldus ar techniką, padedate žmonėms įsikurti? Smulkius remonto, surinkimo ir pajungimo darbus perduokite mums: aprašote darbą patys arba persiunčiate nuorodą klientui, o mes surandame meistrą.",
    cta: "Užsakyti meistrą",
    ctaNote:
      "Užklausa nemokama, partnerio mokesčio nėra. Už darbą atsiskaitoma tiesiogiai su meistru.",
    contactCta: "Parašyti dėl bendradarbiavimo",
    contactSubject: "Bendradarbiavimas su Atvažiuoja.lt",
    whoTitle: "Kam tai tinka",
    who: [
      {
        title: "Nuomos administratoriams ir butų savininkams",
        text: "Lašantis čiaupas, stringanti spyna, užsikimšusi kriauklė ar sienų perdažymas tarp nuomininkų. Užklausoje nurodote buto adresą, o pastaboje parašote, su kuo meistrui tartis dėl patekimo į butą.",
      },
      {
        title: "Trumpalaikės nuomos valdytojams",
        text: "Smulkūs taisymai tarp svečių: šviestuvai, rozetės, baldai, santechnika, valymas. Patogų laiką pasirenkate pačioje užklausoje.",
      },
      {
        title: "NT agentūroms ir brokeriams",
        text: "Butą reikia paruošti pardavimui ar nuomai: perdažyti sienas, sureguliuoti duris ir langus, pakabinti šviestuvus, išvalyti po remonto. Užsakykite patys arba pasidalykite nuoroda su savininku.",
      },
      {
        title: "Baldų, technikos ir apšvietimo parduotuvėms",
        text: "Jei patys nesurenkate ar nepajungiate, duokite pirkėjui mūsų nuorodą: baldų surinkimas, televizoriaus pakabinimas, skalbimo mašinos, orkaitės ar šviestuvo pajungimas.",
      },
      {
        title: "Interjero dizaineriams ir persikraustymo agentūroms",
        text: "Smulkūs įrengimo darbai projekto pabaigoje arba klientui ką tik atsikrausčius. Užklausą galima pildyti lietuvių, anglų ir rusų kalbomis.",
      },
    ],
    howTitle: "Kaip tai veikia",
    how: [
      {
        title: "Aprašote darbą arba persiunčiate nuorodą",
        text: "Užklausos forma užtrunka kelias minutes: darbas, adresas, patogus laikas, nuotraukos. Ją gali užpildyti ir pats nuomininkas ar pirkėjas.",
      },
      {
        title: "Iš karto matote orientacinę kainą",
        text: "Dažniausiems darbams forma parodo kainos rėžį dar prieš pateikiant užklausą. Galutinę kainą meistras patvirtina vietoje.",
      },
      {
        title: "Surandame meistrą ir patvirtiname",
        text: "Parenkame meistrą ir SMS bei el. paštu pranešame, kas ir kada atvyks. Už darbą atsiskaitoma tiesiogiai su meistru.",
      },
    ],
    servicesTitle: "Kokius darbus galima užsakyti",
    faqTitle: "Dažni klausimai",
    faq: [
      {
        question: "Ar tai kainuoja?",
        answer:
          "Ne. Užklausa nemokama ir niekuo neįpareigoja, partnerio mokesčio ar komisinių nėra. Mokama tik meistrui už atliktą darbą.",
      },
      {
        question: "Ar galime gauti sąskaitą įmonei?",
        answer:
          "Dokumentą už darbą išrašo jį atlikęs meistras. Jei sąskaita turi būti išrašyta įmonei, parašykite tai užklausos pastaboje, kad ieškotume meistro, kuris ją išrašo.",
      },
      {
        question: "Kiek užklausų galime pateikti?",
        answer:
          "Kiek reikia. Kiekvienam butui ar darbui pildoma atskira užklausa, kad meistras gautų tikslų adresą ir aprašymą.",
      },
      {
        question: "Ar galime gauti savo nuorodą klientams?",
        answer:
          "Taip. Parašykite mums ir atsiųsime nuorodą su jūsų žyma, kurią galėsite įdėti į laiškus, svetainę ar duoti pirkėjams.",
      },
      {
        question: "Kur dirbate?",
        answer: "Šiuo metu tik Vilniaus mieste.",
      },
    ],
    contactTitle: "Norite pasikalbėti prieš pradedant?",
    contactText:
      "Parašykite, kokių darbų jums dažniausiai prireikia ir kiek jų būna per mėnesį. Atsakysime el. paštu.",
  },
  en: {
    metaTitle: "Handymen for rental flats and business customers in Vilnius",
    metaDescription:
      "For rental managers, agencies and shops in Vilnius: one contact for small repairs, assembly and hookups. The request is free, no partner fee.",
    breadcrumb: "For partners",
    title: "A handyman for your tenants and customers in Vilnius",
    lead: "Do you manage flats, sell furniture or appliances, or help people settle in? Hand the small repair, assembly and hookup jobs to us: describe the job yourself or forward the link to your customer, and we find the pro.",
    cta: "Request a pro",
    ctaNote:
      "The request is free and there is no partner fee. The work is paid directly to the pro.",
    contactCta: "Write to us about working together",
    contactSubject: "Working with Atvažiuoja.lt",
    whoTitle: "Who it is for",
    who: [
      {
        title: "Rental managers and landlords",
        text: "A dripping tap, a sticking lock, a clogged sink or repainting between tenants. Put the flat's address in the request and say in the note who the pro should arrange access with.",
      },
      {
        title: "Short-term rental hosts",
        text: "Small fixes between guests: lights, sockets, furniture, plumbing, cleaning. You pick the time that suits in the request itself.",
      },
      {
        title: "Real-estate agencies and brokers",
        text: "A flat needs preparing for sale or rent: repaint walls, adjust doors and windows, hang lights, clean after renovation. Book it yourself or share the link with the owner.",
      },
      {
        title: "Furniture, appliance and lighting shops",
        text: "If you do not assemble or install yourselves, give the buyer our link: furniture assembly, TV mounting, hooking up a washing machine, oven or light fixture.",
      },
      {
        title: "Interior designers and relocation agencies",
        text: "Small fitting jobs at the end of a project or right after a client moves in. The request can be filled in Lithuanian, English or Russian.",
      },
    ],
    howTitle: "How it works",
    how: [
      {
        title: "Describe the job or forward the link",
        text: "The request form takes a few minutes: the job, the address, a time that suits, photos. The tenant or buyer can fill it in themselves.",
      },
      {
        title: "See an indicative price right away",
        text: "For the most common jobs the form shows a price range before the request is sent. The pro confirms the final price on site.",
      },
      {
        title: "We find the pro and confirm",
        text: "We pick a pro and confirm by SMS and email who is coming and when. The work is paid directly to the pro.",
      },
    ],
    servicesTitle: "What can be booked",
    faqTitle: "Common questions",
    faq: [
      {
        question: "Does it cost anything?",
        answer:
          "No. The request is free and carries no obligation, and there is no partner fee or commission. Only the pro is paid, for the work done.",
      },
      {
        question: "Can we get an invoice for the company?",
        answer:
          "The document for the work is issued by the pro who did it. If the invoice must be made out to a company, say so in the request note so we look for a pro who issues one.",
      },
      {
        question: "How many requests can we send?",
        answer:
          "As many as you need. Each flat or job gets its own request, so the pro receives the exact address and description.",
      },
      {
        question: "Can we get our own link for customers?",
        answer:
          "Yes. Write to us and we will send a link carrying your tag, which you can put in emails, on your site or hand to buyers.",
      },
      {
        question: "Where do you work?",
        answer: "Only in the city of Vilnius for now.",
      },
    ],
    contactTitle: "Want to talk before you start?",
    contactText:
      "Tell us which jobs you need most often and roughly how many a month. We will answer by email.",
  },
  ru: {
    metaTitle: "Мастера для арендных квартир и бизнес-клиентов в Вильнюсе",
    metaDescription:
      "Управляющим арендой, агентствам и магазинам в Вильнюсе: один контакт для мелкого ремонта, сборки и подключения. Заявка бесплатна.",
    breadcrumb: "Партнёрам",
    title: "Мастер для ваших арендаторов и клиентов в Вильнюсе",
    lead: "Управляете квартирами, продаёте мебель или технику, помогаете людям обустроиться? Передайте мелкий ремонт, сборку и подключение нам: опишите работу сами или перешлите ссылку клиенту, а мы найдём мастера.",
    cta: "Вызвать мастера",
    ctaNote:
      "Заявка бесплатна, партнёрской платы нет. Работа оплачивается напрямую мастеру.",
    contactCta: "Написать о сотрудничестве",
    contactSubject: "Сотрудничество с Atvažiuoja.lt",
    whoTitle: "Кому это подходит",
    who: [
      {
        title: "Управляющим арендой и владельцам квартир",
        text: "Капающий кран, заедающий замок, засор в раковине или покраска стен между арендаторами. В заявке укажите адрес квартиры, а в примечании напишите, с кем мастеру договариваться о доступе.",
      },
      {
        title: "Управляющим краткосрочной арендой",
        text: "Мелкий ремонт между гостями: светильники, розетки, мебель, сантехника, уборка. Удобное время выбираете прямо в заявке.",
      },
      {
        title: "Агентствам недвижимости и брокерам",
        text: "Квартиру нужно подготовить к продаже или аренде: перекрасить стены, отрегулировать двери и окна, повесить светильники, убрать после ремонта. Закажите сами или поделитесь ссылкой с владельцем.",
      },
      {
        title: "Магазинам мебели, техники и освещения",
        text: "Если вы сами не собираете и не подключаете, дайте покупателю нашу ссылку: сборка мебели, монтаж телевизора, подключение стиральной машины, духовки или светильника.",
      },
      {
        title: "Дизайнерам интерьера и релокационным агентствам",
        text: "Мелкие работы в конце проекта или сразу после переезда клиента. Заявку можно заполнить на литовском, английском или русском.",
      },
    ],
    howTitle: "Как это работает",
    how: [
      {
        title: "Опишите работу или перешлите ссылку",
        text: "Заявка занимает несколько минут: работа, адрес, удобное время, фото. Её может заполнить и сам арендатор или покупатель.",
      },
      {
        title: "Сразу видите ориентировочную цену",
        text: "Для самых частых работ форма показывает диапазон цены ещё до отправки заявки. Окончательную цену мастер подтверждает на месте.",
      },
      {
        title: "Находим мастера и подтверждаем",
        text: "Подбираем мастера и сообщаем по SMS и эл. почте, кто и когда приедет. Работа оплачивается напрямую мастеру.",
      },
    ],
    servicesTitle: "Какие работы можно заказать",
    faqTitle: "Частые вопросы",
    faq: [
      {
        question: "Это платно?",
        answer:
          "Нет. Заявка бесплатна и ни к чему не обязывает, партнёрской платы или комиссии нет. Оплачивается только работа мастера.",
      },
      {
        question: "Можно получить счёт на компанию?",
        answer:
          "Документ за работу выписывает мастер, который её выполнил. Если счёт нужен на компанию, напишите об этом в примечании к заявке, чтобы мы искали мастера, который его выписывает.",
      },
      {
        question: "Сколько заявок можно отправить?",
        answer:
          "Сколько нужно. На каждую квартиру или работу заполняется отдельная заявка, чтобы мастер получил точный адрес и описание.",
      },
      {
        question: "Можно получить свою ссылку для клиентов?",
        answer:
          "Да. Напишите нам, и мы пришлём ссылку с вашей меткой: её можно вставить в письма, на сайт или дать покупателям.",
      },
      {
        question: "Где вы работаете?",
        answer: "Пока только в городе Вильнюсе.",
      },
    ],
    contactTitle: "Хотите обсудить до начала?",
    contactText:
      "Напишите, какие работы нужны вам чаще всего и сколько их бывает в месяц. Ответим по эл. почте.",
  },
};
