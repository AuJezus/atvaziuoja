/**
 * Search-phrase headings for problem SEO pages.
 *
 * Catalog labels are written for the wizard ("Teka / laša čiaupas",
 * "Jungiklis") and make weak page titles. `h1` is the phrase people search
 * for (page <h1> and <title>); `job` is the same work as a lowercase noun
 * phrase that reads naturally inside FAQ sentences ("Kiek kainuoja … ?").
 *
 * Keys: `${categoryId}.${problemId}`. Missing key → catalog label is used.
 */
export type ProblemSeo = { h1: string; job?: string };

export const problemSeoLt: Record<string, ProblemSeo> = {
  "santechnikas.uzsikimusi-kanalizacija": {
    h1: "Užsikimšusi kanalizacija",
    job: "kanalizacijos valymas",
  },
  "santechnikas.teka-ciaupas": {
    h1: "Lašantis čiaupas – remontas ir keitimas",
    job: "lašančio čiaupo remontas",
  },
  "santechnikas.bega-vanduo-tualete": {
    h1: "Bėga vanduo tualete – bakelio remontas",
    job: "klozeto bakelio remontas",
  },
  "santechnikas.klozeto-keitimas": { h1: "Klozeto keitimas" },
  "santechnikas.boileris": {
    h1: "Boilerio remontas ir keitimas",
    job: "boilerio remontas",
  },
  "santechnikas.radiatorius": {
    h1: "Radiatoriaus remontas ir nuorinimas",
    job: "radiatoriaus remontas",
  },
  "santechnikas.skalbimo-masinos-pajungimas": {
    h1: "Skalbimo mašinos pajungimas",
  },
  "elektrikas.nera-sroves": {
    h1: "Dingo elektra – gedimo šalinimas",
    job: "elektros gedimo šalinimas",
  },
  "elektrikas.kistukinis-lizdas": {
    h1: "Rozetės keitimas ir montavimas",
    job: "rozetės keitimas",
  },
  "elektrikas.sviestuvas": {
    h1: "Šviestuvo montavimas ir pajungimas",
    job: "šviestuvo montavimas",
  },
  "elektrikas.jungiklis": {
    h1: "Jungiklio keitimas ir montavimas",
    job: "jungiklio keitimas",
  },
  "elektrikas.saugikliai-skydelis": {
    h1: "Elektros skydelio ir saugiklių keitimas",
    job: "elektros skydelio tvarkymas",
  },
  "elektrikas.nuotekio-rele": { h1: "Nuotėkio relės montavimas" },
  "elektrikas.buitines-technikos-pajungimas": {
    h1: "Buitinės technikos elektros pajungimas",
    job: "buitinės technikos pajungimas prie elektros",
  },
  "baldininkas.ikea-komoda-stalas": {
    h1: "IKEA ir kitų baldų surinkimas",
    job: "IKEA baldų surinkimas",
  },
  "baldininkas.lova-sofa": {
    h1: "Lovos ir sofos surinkimas",
    job: "lovos ar sofos surinkimas",
  },
  "baldininkas.spinta-pax": {
    h1: "Spintos surinkimas (PAX ir kt.)",
    job: "spintos surinkimas",
  },
  "baldininkas.virtuves-montavimas": { h1: "Virtuvės baldų montavimas" },
  "baldininkas.isardymas-kraustymas": {
    h1: "Baldų išardymas ir surinkimas kraustantis",
    job: "baldų išardymas kraustantis",
  },
  "baldininkas.lentynu-kabinimas": {
    h1: "Lentynų ir spintelių kabinimas",
    job: "lentynų ar spintelių kabinimas",
  },
  "baldininkas.baldu-remontas": {
    h1: "Baldų remontas (vyriai, fasadai)",
    job: "baldų remontas",
  },
  "dazytojas.sienu-perdazymas": {
    h1: "Sienų dažymas ir perdažymas",
    job: "sienų perdažymas",
  },
  "dazytojas.glaistymas-dazymas": { h1: "Sienų glaistymas ir dažymas" },
  "dazytojas.lubu-dazymas": { h1: "Lubų dažymas" },
  "dazytojas.sienos-ir-lubos": {
    h1: "Kambario dažymas (sienos ir lubos)",
    job: "kambario dažymas",
  },
  "dazytojas.buto-dazymas": { h1: "Buto dažymas" },
  "dazytojas.tapetu-klijavimas": { h1: "Tapetų klijavimas" },
  "dazytojas.tapetu-nuemimas-dazymas": {
    h1: "Tapetų nuėmimas ir sienų dažymas",
  },
  "meistras.duru-montavimas": { h1: "Durų montavimas" },
  "meistras.duru-remontas": {
    h1: "Durų remontas ir reguliavimas",
    job: "durų remontas ar reguliavimas",
  },
  // "remontas" moved to its own page (meistras.langu-remontas, 2026-12).
  "meistras.langu-reguliavimas": {
    h1: "Plastikinių langų reguliavimas",
    job: "langų reguliavimas",
  },
  "meistras.spynu-keitimas": { h1: "Spynų keitimas" },
  "meistras.tv-montavimas": {
    h1: "Televizoriaus (TV) montavimas ant sienos",
    job: "televizoriaus montavimas ant sienos",
  },
  "meistras.lentynu-kabinimas": {
    h1: "Lentynų, karnizų ir veidrodžių kabinimas",
    job: "lentynų, karnizų ar veidrodžių kabinimas",
  },
  "meistras.buitines-technikos-pajungimas": {
    h1: "Buitinės technikos pajungimas",
  },
  "valymas.iprastas-valymas": {
    h1: "Butų ir namų valymas",
    job: "įprastas buto ar namo valymas",
  },
  "valymas.generalinis-valymas": { h1: "Generalinis valymas" },
  "valymas.valymas-po-remonto": { h1: "Valymas po remonto" },
  "valymas.langu-valymas": { h1: "Langų valymas" },
  "valymas.minkstu-baldu-valymas": { h1: "Minkštų baldų cheminis valymas" },
  "valymas.kilimu-valymas": {
    h1: "Kilimų ir kiliminės dangos valymas",
    job: "kilimų valymas",
  },
  "valymas.valymas-po-nuomininku": {
    h1: "Valymas po nuomininkų ir išsikraustymo",
    job: "valymas po nuomininkų",
  },
  "sodas.vejos-pjovimas": {
    h1: "Vejos ir žolės pjovimas",
    job: "vejos pjovimas",
  },
  "sodas.medziu-genejimas-pjovimas": {
    h1: "Medžių pjovimas ir genėjimas",
    job: "medžių pjovimas ar genėjimas",
  },
  "sodas.apleisto-sklypo-tvarkymas": { h1: "Apleisto sklypo tvarkymas" },
  "sodas.gyvatvoriu-karpymas": { h1: "Gyvatvorių karpymas" },
  "sodas.sniego-valymas": { h1: "Sniego valymas" },
  "sodas.vaismedziu-genejimas": { h1: "Vaismedžių genėjimas" },
  "sodas.kelmu-frezavimas": {
    h1: "Kelmų frezavimas ir rovimas",
    job: "kelmų frezavimas",
  },
};

export const problemSeoEn: Record<string, ProblemSeo> = {
  "santechnikas.uzsikimusi-kanalizacija": {
    h1: "Clogged drain cleaning",
    job: "unclogging a drain",
  },
  "santechnikas.teka-ciaupas": { h1: "Leaking tap repair" },
  "santechnikas.bega-vanduo-tualete": { h1: "Running toilet repair" },
  "santechnikas.boileris": {
    h1: "Boiler and water heater repair",
    job: "boiler repair",
  },
  "santechnikas.radiatorius": { h1: "Radiator repair and bleeding", job: "radiator repair" },
  "elektrikas.nera-sroves": {
    h1: "Power outage and electrical fault repair",
    job: "electrical fault repair",
  },
  "elektrikas.kistukinis-lizdas": {
    h1: "Socket replacement and installation",
    job: "socket replacement",
  },
  "elektrikas.sviestuvas": { h1: "Light fixture installation" },
  "elektrikas.jungiklis": {
    h1: "Light switch replacement",
    job: "light switch replacement",
  },
  "elektrikas.saugikliai-skydelis": {
    h1: "Fuse box and breaker replacement",
    job: "fuse box work",
  },
  "elektrikas.nuotekio-rele": { h1: "RCD installation" },
  "baldininkas.ikea-komoda-stalas": {
    h1: "IKEA and flat-pack furniture assembly",
    job: "IKEA furniture assembly",
  },
  "baldininkas.lova-sofa": {
    h1: "Bed and sofa assembly",
    job: "bed or sofa assembly",
  },
  "baldininkas.spinta-pax": {
    h1: "Wardrobe assembly (PAX etc.)",
    job: "wardrobe assembly",
  },
  "baldininkas.virtuves-montavimas": { h1: "Kitchen furniture installation" },
  "baldininkas.isardymas-kraustymas": {
    h1: "Furniture dismantling for moving",
    job: "furniture dismantling",
  },
  "baldininkas.lentynu-kabinimas": {
    h1: "Shelf and cabinet hanging",
    job: "shelf or cabinet hanging",
  },
  "baldininkas.baldu-remontas": {
    h1: "Furniture repair (hinges, fronts)",
    job: "furniture repair",
  },
  "dazytojas.sienos-ir-lubos": {
    h1: "Room painting (walls and ceiling)",
    job: "room painting",
  },
  "dazytojas.buto-dazymas": { h1: "Apartment painting" },
  "meistras.duru-remontas": {
    h1: "Door repair and adjustment",
    job: "door repair or adjustment",
  },
  "meistras.langu-reguliavimas": {
    h1: "Window adjustment (winter and summer mode)",
    job: "window adjustment",
  },
  "meistras.lentynu-kabinimas": {
    h1: "Shelf, curtain rail and mirror hanging",
    job: "hanging shelves, curtain rails or mirrors",
  },
  "valymas.iprastas-valymas": {
    h1: "Apartment and house cleaning",
    job: "regular home cleaning",
  },
  "valymas.valymas-po-nuomininku": {
    h1: "Move-out and end-of-tenancy cleaning",
    job: "move-out cleaning",
  },
  "sodas.medziu-genejimas-pjovimas": {
    h1: "Tree felling and pruning",
    job: "tree felling or pruning",
  },
};

export const problemSeoRu: Record<string, ProblemSeo> = {
  "santechnikas.uzsikimusi-kanalizacija": {
    h1: "Засор канализации – прочистка",
    job: "прочистка канализации",
  },
  "santechnikas.teka-ciaupas": {
    h1: "Ремонт и замена смесителя",
    job: "ремонт смесителя",
  },
  "santechnikas.bega-vanduo-tualete": {
    h1: "Течёт унитаз – ремонт бачка",
    job: "ремонт бачка унитаза",
  },
  "santechnikas.boileris": {
    h1: "Ремонт и замена бойлера",
    job: "ремонт бойлера",
  },
  "santechnikas.radiatorius": {
    h1: "Ремонт радиатора отопления",
    job: "ремонт радиатора",
  },
  "elektrikas.nera-sroves": {
    h1: "Нет электричества – поиск неисправности",
    job: "устранение неисправности электрики",
  },
  "elektrikas.kistukinis-lizdas": {
    h1: "Замена и установка розеток",
    job: "замена розетки",
  },
  "elektrikas.jungiklis": {
    h1: "Замена и установка выключателей",
    job: "замена выключателя",
  },
  "elektrikas.saugikliai-skydelis": {
    h1: "Замена автоматов и ремонт электрощитка",
    job: "ремонт электрощитка",
  },
  "elektrikas.nuotekio-rele": { h1: "Установка УЗО" },
  "elektrikas.buitines-technikos-pajungimas": {
    h1: "Подключение бытовой техники к электросети",
    job: "подключение бытовой техники к электросети",
  },
  "baldininkas.ikea-komoda-stalas": {
    h1: "Сборка мебели IKEA и корпусной мебели",
    job: "сборка мебели IKEA",
  },
  "baldininkas.lova-sofa": {
    h1: "Сборка кровати и дивана",
    job: "сборка кровати или дивана",
  },
  "baldininkas.spinta-pax": {
    h1: "Сборка шкафа (PAX и др.)",
    job: "сборка шкафа",
  },
  "baldininkas.lentynu-kabinimas": {
    h1: "Навеска полок и шкафчиков",
    job: "навеска полок или шкафчиков",
  },
  "baldininkas.baldu-remontas": {
    h1: "Ремонт мебели (петли, фасады)",
    job: "ремонт мебели",
  },
  "dazytojas.buto-dazymas": { h1: "Покраска квартиры" },
  "meistras.duru-remontas": {
    h1: "Ремонт и регулировка дверей",
    job: "ремонт или регулировка дверей",
  },
  "meistras.langu-reguliavimas": {
    h1: "Регулировка пластиковых окон (зима–лето)",
    job: "регулировка окон",
  },
  "meistras.buitines-technikos-pajungimas": {
    h1: "Подключение бытовой техники",
  },
  "valymas.iprastas-valymas": {
    h1: "Уборка квартир и домов",
    job: "регулярная уборка",
  },
  "valymas.kilimu-valymas": {
    h1: "Чистка ковров и ковролина",
    job: "чистка ковров",
  },
  "valymas.valymas-po-nuomininku": {
    h1: "Уборка после арендаторов и выезда",
    job: "уборка после арендаторов",
  },
  "sodas.vejos-pjovimas": {
    h1: "Стрижка газона и покос травы",
    job: "стрижка газона",
  },
  "sodas.medziu-genejimas-pjovimas": {
    h1: "Спил и обрезка деревьев",
    job: "спил или обрезка деревьев",
  },
};

/** Lowercase the first letter unless the first word is an acronym (IKEA, TV, УЗО). */
export function lowerFirst(text: string) {
  const first = text.split(/[\s,(]/)[0] ?? "";
  if (first.length > 1 && first === first.toUpperCase()) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export function resolveSeo(
  map: Record<string, ProblemSeo>,
  key: string,
  fallbackLabel: string,
) {
  const h1 = map[key]?.h1 ?? fallbackLabel;
  const job = map[key]?.job ?? lowerFirst(h1);
  return { h1, job };
}

/** "apie 1–2 val." + "." must not become "val..". */
export function sentence(text: string) {
  return text.endsWith(".") ? text : `${text}.`;
}
