/**
 * Builds `problemPages` + thickened category extras for lt/en/ru offline.
 *
 *   pnpm exec tsx scripts/gen-problem-pages-messages.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  categories,
  isCatchAllProblem,
  type CatalogProblem,
} from "../src/config/catalog";
import {
  categoryExtrasLt,
  problemBlurbsLt as baseBlurbsLt,
} from "./problem-page-blurbs-lt";
import { en as baseEn, ru as baseRu, type LocaleCopy } from "./problem-page-i18n";
import { problemGuidesLt, type GuideSection } from "./problem-page-guides-lt";
import {
  problemSeoEn as baseSeoEn,
  problemSeoLt as baseSeoLt,
  problemSeoRu as baseSeoRu,
  resolveSeo,
  sentence,
} from "./problem-page-seo";
import {
  categoryWhatWeDoEn,
  categoryWhatWeDoLt,
  categoryWhatWeDoRu,
  faqQ3En as baseFaqQ3En,
  faqQ3Lt as baseFaqQ3Lt,
  faqQ3Ru as baseFaqQ3Ru,
  whatWeDoFocusEn as baseFocusEn,
  whatWeDoFocusLt as baseFocusLt,
  whatWeDoFocusRu as baseFocusRu,
} from "./problem-page-uniqueness";
import {
  jobs2026Blurbs,
  jobs2026Faq3,
  jobs2026Focus,
  jobs2026Seo,
} from "./problem-page-jobs-2026-12";

// Jobs added 2026-12 keep their copy in one file; merge it into the base maps.
const problemBlurbsLt = { ...baseBlurbsLt, ...jobs2026Blurbs("lt") };
const en: LocaleCopy = {
  ...baseEn,
  problemBlurbs: { ...baseEn.problemBlurbs, ...jobs2026Blurbs("en") },
};
const ru: LocaleCopy = {
  ...baseRu,
  problemBlurbs: { ...baseRu.problemBlurbs, ...jobs2026Blurbs("ru") },
};
const problemSeoLt = { ...baseSeoLt, ...jobs2026Seo("lt") };
const problemSeoEn = { ...baseSeoEn, ...jobs2026Seo("en") };
const problemSeoRu = { ...baseSeoRu, ...jobs2026Seo("ru") };
const faqQ3Lt = { ...baseFaqQ3Lt, ...jobs2026Faq3("lt") };
const faqQ3En = { ...baseFaqQ3En, ...jobs2026Faq3("en") };
const faqQ3Ru = { ...baseFaqQ3Ru, ...jobs2026Faq3("ru") };
const whatWeDoFocusLt = { ...baseFocusLt, ...jobs2026Focus("lt") };
const whatWeDoFocusEn = { ...baseFocusEn, ...jobs2026Focus("en") };
const whatWeDoFocusRu = { ...baseFocusRu, ...jobs2026Focus("ru") };

const faqQ2ByCategoryLt: Record<string, string> = {
  santechnikas: "Kiek trunka santechnikos darbas?",
  elektrikas: "Kiek trunka elektros darbas?",
  baldininkas: "Kiek trunka baldų surinkimas ar montavimas?",
  dazytojas: "Kiek trunka dažymo darbai?",
  meistras: "Kiek trunka meistro vizitas?",
  valymas: "Kiek trunka valymas?",
  sodas: "Kiek trunka sodo darbai?",
};

const faqQ2ByCategoryEn: Record<string, string> = {
  santechnikas: "How long does the plumbing job take?",
  elektrikas: "How long does the electrical job take?",
  baldininkas: "How long does furniture assembly or install take?",
  dazytojas: "How long does the painting job take?",
  meistras: "How long does a handyman visit take?",
  valymas: "How long does the cleaning take?",
  sodas: "How long does the garden work take?",
};

const faqQ2ByCategoryRu: Record<string, string> = {
  santechnikas: "Сколько займёт сантехническая работа?",
  elektrikas: "Сколько займёт электроработа?",
  baldininkas: "Сколько займёт сборка или монтаж мебели?",
  dazytojas: "Сколько займут малярные работы?",
  meistras: "Сколько займёт визит мастера на час?",
  valymas: "Сколько займёт уборка?",
  sodas: "Сколько займут садовые работы?",
};

type ProblemPage = {
  title: string;
  metaTitle: string;
  intro: string;
  metaDescription: string;
  whatWeDo: string[];
  faq: {
    q1: string;
    a1: string;
    q2: string;
    a2: string;
    q3: string;
    a3: string;
    /** "Where can I book this in Vilnius?": names the service in a quotable sentence. */
    q4: string;
    a4: string;
  };
  /** Optional long-form sections (high-demand pages only). */
  guide?: GuideSection[];
};

const dir = new URL("..", import.meta.url).pathname;

function readMessages(locale: string) {
  return JSON.parse(
    readFileSync(`${dir}messages/${locale}.json`, "utf8"),
  ) as Record<string, unknown>;
}

function writeMessages(locale: string, data: Record<string, unknown>) {
  writeFileSync(
    `${dir}messages/${locale}.json`,
    `${JSON.stringify(data, null, 2)}\n`,
  );
}

function priceText(problem: CatalogProblem, copy: LocaleCopy) {
  if (problem.priceFrom == null) return null;
  if (problem.priceTo == null || problem.priceTo === problem.priceFrom) {
    return copy.fromPrice(problem.priceFrom);
  }
  return copy.priceRange(problem.priceFrom, problem.priceTo);
}

function durationText(problem: CatalogProblem, copy: LocaleCopy) {
  if (problem.durationFrom == null || !problem.durationUnit) return null;
  const unit = problem.durationUnit === "days" ? copy.days : copy.hours;
  if (
    problem.durationTo == null ||
    problem.durationTo === problem.durationFrom
  ) {
    return copy.durationAbout(`${copy.num(problem.durationFrom)} ${unit}`);
  }
  return copy.durationAbout(
    `${copy.num(problem.durationFrom)}–${copy.num(problem.durationTo)} ${unit}`,
  );
}

function buildProblemPage(
  categoryId: string,
  key: string,
  label: string,
  problem: CatalogProblem,
  blurb: string,
  copy: LocaleCopy,
  whatWeDoByCategory: Record<string, (price: string | null) => string[]>,
  whatWeDoFocus: Record<string, string>,
  faqQ3: Record<string, { q: string; a: string }>,
  faqQ2ByCategory: Record<string, string>,
  seo: Record<string, { h1: string; job?: string }>,
): ProblemPage {
  const price = priceText(problem, copy);
  const duration = durationText(problem, copy);
  const q3 = faqQ3[key];
  if (!q3) throw new Error(`Missing FAQ q3 for ${key}`);
  const whatWeDoFn = whatWeDoByCategory[categoryId];
  if (!whatWeDoFn) throw new Error(`Missing whatWeDo for ${categoryId}`);
  const focus = whatWeDoFocus[key];
  if (!focus) throw new Error(`Missing whatWeDo focus for ${key}`);
  const q2 = faqQ2ByCategory[categoryId] ?? copy.faq.q2;
  const { h1, job } = resolveSeo(seo, key, label);
  label = h1;

  return {
    title: `${label}${copy.titleSuffix}`,
    metaTitle: copy.metaTitle(label, price),
    // Blurb first so unique content dominates; short price/duration/CTA after.
    intro: `${blurb}${price ? copy.introPrice(price) : ""}${duration ? copy.introDuration(duration) : ""} ${copy.introCta.trim()}`,
    metaDescription: copy.metaDescription(label, price),
    whatWeDo: [focus, ...whatWeDoFn(price).slice(1)],
    faq: {
      q1: copy.faq.q1(job),
      a1: copy.faq.a1(price, job),
      q2,
      a2: copy.faq.a2(duration, label, job),
      q3: q3.q,
      a3: q3.a,
      q4: copy.faq.q4(job),
      a4: copy.faq.a4(job),
    },
  };
}

const ltChrome = {
  problemPage: {
    breadcrumbHome: "Pradžia",
    breadcrumbLabel: "Kelias",
    priceLabel: "Orientacinė kaina",
    durationLabel: "Trukmė",
    priceDisclaimer:
      "Nurodyta suma — orientacinis Vilniaus rinkos rėžis tik už darbą, be medžiagų. Galutinę kainą meistras patvirtina vietoje.",
    whatWeDoTitle: "Ką atliekame",
    faqTitle: "Dažniausi klausimai",
    needHelpTitle: "Reikia meistro?",
    needHelpText:
      "Užklausa užtruks kelias minutes. Problema jau bus pažymėta — beliks laikas ir kontaktai.",
    cta: "Kviesti meistrą",
    relatedTitle: "Panašūs darbai",
  },
  servicesHub: {
    title: "Paslaugos Vilniuje",
    intro:
      "Pasirinkite sritį — matysite dažniausius darbus, orientacines kainas ir galėsite pateikti užklausą meistrui Vilniuje.",
    popularTitle: "Populiariausi darbai",
    breadcrumbHome: "Pradžia",
    breadcrumbLabel: "Kelias",
  },
  metaProblem: {
    description:
      "{title}. Pateikite užklausą internetu — surasime meistrą Vilniuje ir pranešime, kada atvyks.",
    notFoundTitle: "Darbas nerastas",
    notFoundDescription: "Toks darbas nerastas.",
  },
  metaServicesHub: {
    title: "Paslaugos Vilniuje",
    description:
      "Santechnikas, elektrikas, baldininkas, dažytojas, namų meistras, valymas ir sodo darbai Vilniuje — kainos, trukmė ir užklausa internetu.",
  },
  headerServices: "Paslaugos",
  servicePageSections: {
    calloutTitle: "Iškvietimas Vilniuje",
    pricingTitle: "Kaip skaičiuojama kaina",
    prepareTitle: "Ką paruošti prieš atvykstant",
  },
};

function buildLtProblemPage(
  categoryId: string,
  key: string,
  problem: CatalogProblem,
  blurb: string,
): ProblemPage {
  const price =
    problem.priceFrom == null
      ? null
      : problem.priceTo == null || problem.priceTo === problem.priceFrom
        ? `nuo ${problem.priceFrom} €`
        : `${problem.priceFrom}–${problem.priceTo} €`;
  const duration =
    problem.durationFrom == null || !problem.durationUnit
      ? null
      : (() => {
          const unit = problem.durationUnit === "days" ? "d." : "val.";
          const num = (n: number) => String(n).replace(".", ",");
          if (
            problem.durationTo == null ||
            problem.durationTo === problem.durationFrom
          ) {
            return `apie ${num(problem.durationFrom)} ${unit}`;
          }
          return `apie ${num(problem.durationFrom)}–${num(problem.durationTo)} ${unit}`;
        })();

  const q3 = faqQ3Lt[key];
  if (!q3) throw new Error(`Missing LT FAQ q3 ${key}`);
  const whatWeDoFn = categoryWhatWeDoLt[categoryId];
  if (!whatWeDoFn) throw new Error(`Missing LT whatWeDo ${categoryId}`);
  const focus = whatWeDoFocusLt[key];
  if (!focus) throw new Error(`Missing LT whatWeDo focus ${key}`);

  const { h1, job } = resolveSeo(problemSeoLt, key, problem.label);

  return {
    title: `${h1} Vilniuje`,
    metaTitle: price
      ? `${h1} Vilniuje${h1.includes("–") ? "," : " –"} kaina ${price}`
      : `${h1} Vilniuje`,
    intro: `${blurb}${price ? ` Orientacinė kaina Vilniuje — ${price} už darbą (be medžiagų).` : ""}${duration ? ` Tipinė trukmė — ${sentence(duration)}` : ""} Pateikite užklausą Atvažiuoja.lt — pasirinksite laiką, o mes pranešime, kuris meistras atvyks.`,
    metaDescription: price
      ? `${h1} Vilniuje: darbas ${price}, medžiagos atskirai. Užklausa internetu – surasime meistrą ir pranešime, kada atvyks.`
      : `${h1} Vilniuje. Užklausa internetu – surasime meistrą ir pranešime apie atvykimą darbo valandomis.`,
    whatWeDo: [focus, ...whatWeDoFn(price).slice(1)],
    faq: {
      q1: `Kiek kainuoja ${job} Vilniuje?`,
      a1: price
        ? `Orientacinė kaina už darbą „${job}“ Vilniuje — ${price}. Tai suma tik už darbą: medžiagos ir dalys skaičiuojamos atskirai. Tikslią sumą meistras patvirtina apžiūrėjęs vietoje.`
        : `Kaina už darbą „${job}“ priklauso nuo apimties. Aprašykite darbą užklausoje — įvertinsime individualiai, o galutinę sumą meistras patvirtins vietoje.`,
      q2: faqQ2ByCategoryLt[categoryId] ?? "Per kiek laiko sutvarkoma?",
      a2: duration
        ? `Darbas „${job}“ dažniausiai užtrunka ${sentence(duration)} Užklausoje pasirenkate laiko langą darbo valandomis (7:00–18:00), o ne tikslią minutę — taip greičiau randame laisvą meistrą.`
        : `Trukmė darbui „${job}“ priklauso nuo situacijos. Užklausoje pasirenkate laiko langą darbo valandomis (7:00–18:00), o meistras vietoje pasakys tikslesnį laiką.`,
      q3: q3.q,
      a3: q3.a,
      q4: `Kur Vilniuje užsisakyti paslaugą „${job}“?`,
      a4: `Paslaugą „${job}“ Vilniuje galite užsisakyti per Atvažiuoja.lt. Užklausą pateikiate internetu lietuvių, anglų arba rusų kalba ir pasirenkate laiko langą, o mes surandame meistrą ir SMS žinute bei el. paštu pranešame, kas ir kada atvyks. Užklausa nemokama, o už darbą atsiskaitote tiesiogiai su meistru.`,
    },
    ...(problemGuidesLt[key] ? { guide: problemGuidesLt[key] } : {}),
  };
}

function applyBundle(
  locale: "lt" | "en" | "ru",
  bundle: {
    problemPages: Record<string, Record<string, ProblemPage>>;
    servicePagesExtra: Record<
      string,
      { callout: string; pricing: string; prepare: string }
    >;
    problemPage: Record<string, string>;
    servicesHub: Record<string, string>;
    metaProblem: Record<string, string>;
    metaServicesHub: Record<string, string>;
    headerServices: string;
    servicePageSections: Record<string, string>;
  },
) {
  const messages = readMessages(locale);
  const meta = messages.meta as Record<string, unknown>;
  meta.problem = bundle.metaProblem;
  meta.servicesHub = bundle.metaServicesHub;

  const header = messages.header as Record<string, unknown>;
  header.services = bundle.headerServices;

  messages.problemPage = bundle.problemPage;
  messages.servicesHub = {
    ...(messages.servicesHub as Record<string, unknown>),
    ...bundle.servicesHub,
  };
  messages.problemPages = bundle.problemPages;

  const servicePages = messages.servicePages as Record<
    string,
    Record<string, unknown>
  >;
  for (const [categoryId, extras] of Object.entries(bundle.servicePagesExtra)) {
    servicePages[categoryId] = {
      ...servicePages[categoryId],
      ...extras,
    };
  }

  const servicePage = messages.servicePage as Record<string, unknown>;
  Object.assign(servicePage, bundle.servicePageSections);

  writeMessages(locale, messages);
}

function buildForLocale(locale: "lt" | "en" | "ru") {
  const messages = readMessages(locale);
  const catalog = messages.catalog as {
    problems: Record<string, Record<string, string>>;
  };

  if (locale === "lt") {
    const problemPages: Record<string, Record<string, ProblemPage>> = {};
    for (const category of categories) {
      if (category.id === "nezinau") continue;
      problemPages[category.id] = {};
      for (const problem of category.problems) {
        if (isCatchAllProblem(problem.id)) continue;
        const key = `${category.id}.${problem.id}`;
        const blurb = problemBlurbsLt[key];
        if (!blurb) throw new Error(`Missing LT blurb ${key}`);
        problemPages[category.id][problem.id] = buildLtProblemPage(
          category.id,
          key,
          problem,
          blurb,
        );
      }
    }
    return {
      problemPages,
      servicePagesExtra: categoryExtrasLt,
      ...ltChrome,
    };
  }

  const copy = locale === "en" ? en : ru;
  const whatWeDo =
    locale === "en" ? categoryWhatWeDoEn : categoryWhatWeDoRu;
  const whatWeDoFocus =
    locale === "en" ? whatWeDoFocusEn : whatWeDoFocusRu;
  const faqQ3 = locale === "en" ? faqQ3En : faqQ3Ru;
  const faqQ2 =
    locale === "en" ? faqQ2ByCategoryEn : faqQ2ByCategoryRu;
  const problemPages: Record<string, Record<string, ProblemPage>> = {};
  for (const category of categories) {
    if (category.id === "nezinau") continue;
    problemPages[category.id] = {};
    for (const problem of category.problems) {
      if (isCatchAllProblem(problem.id)) continue;
      const key = `${category.id}.${problem.id}`;
      const blurb = copy.problemBlurbs[key];
      if (!blurb) throw new Error(`Missing ${locale} blurb ${key}`);
      const label =
        catalog.problems[category.id]?.[problem.id] ?? problem.label;
      problemPages[category.id][problem.id] = buildProblemPage(
        category.id,
        key,
        label,
        problem,
        blurb,
        copy,
        whatWeDo,
        whatWeDoFocus,
        faqQ3,
        faqQ2,
        locale === "en" ? problemSeoEn : problemSeoRu,
      );
    }
  }

  return {
    problemPages,
    servicePagesExtra: copy.categoryExtras,
    problemPage: copy.problemPage,
    servicesHub: {
      ...copy.servicesHub,
      popularTitle: locale === "en" ? "Popular jobs" : "Популярные работы",
    },
    metaProblem: copy.metaProblem,
    metaServicesHub: copy.metaServicesHub,
    headerServices: copy.headerServices,
    servicePageSections: copy.servicePageSections,
  };
}

for (const locale of ["lt", "en", "ru"] as const) {
  const bundle = buildForLocale(locale);
  const count = Object.values(bundle.problemPages).reduce(
    (n, pages) => n + Object.keys(pages).length,
    0,
  );
  if (count !== 59) throw new Error(`${locale}: expected 59 problems, got ${count}`);
  applyBundle(locale, bundle);
  console.log(`wrote ${locale} (${count} problem pages)`);
}
