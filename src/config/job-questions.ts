import { getProblem, type CategoryId } from "@/config/catalog";

/**
 * Facts a meistras needs before quoting a job. These are prompt input for the
 * wizard interview, not UI strings — the model asks for them in the customer's
 * locale, so they are authored once in Lithuanian.
 */
export type JobFact = {
  /** Stable key stored on the request so the brief stays comparable. */
  id: string;
  /** What the meistras needs to know. */
  label: string;
  /** Seeds the model's quick replies so most answers are one tap. */
  suggestions?: string[];
  /** Photo answers this far better than words. */
  wantsPhoto?: boolean;
  /** `jobFacts` message path for chips / stored labels. */
  messageKey?: string;
};

const WALL_TYPES = ["Gipso kartonas", "Betonas", "Plyta", "Silikatas", "Nežinau"];
const ROOMS = ["Virtuvė", "Vonia", "WC", "Kambarys", "Koridorius"];

/**
 * Each fact must be answerable in one tap: ask about a single thing and make
 * sure `suggestions` cover the whole question. Labels that bundle two
 * dimensions ("type and height") leave half the answer missing, because the
 * customer taps one chip and moves on.
 */

/**
 * Only for jobs where access/materials actually change the quote (bulky carries).
 * Diagnostic jobs (power outage, leak, etc.) skip these — they just annoy people.
 */
export const accessHeavyCategories = new Set<CategoryId>([
  "baldininkas",
  "dazytojas",
  "sodas",
  "valymas",
]);

export const accessFacts: JobFact[] = [
  {
    id: "objektas",
    label: "Ar tai butas su liftu, butas be lifto, ar namas",
    suggestions: ["Butas su liftu", "Butas be lifto", "Namas"],
  },
];

/** Job-specific facts, keyed `${categoryId}:${problemId}`. */
export const jobFacts: Record<string, JobFact[]> = {
  // --- Santechnikas -------------------------------------------------------
  "santechnikas:uzsikimusi-kanalizacija": [
    { id: "vieta", label: "Kurioje vietoje užsikimšę", suggestions: ROOMS },
    {
      id: "irenginys",
      label: "Kas būtent užsikimšę",
      suggestions: ["Kriauklė", "Klozetas", "Vonia ar dušas", "Keli iš karto"],
    },
    {
      id: "mastas",
      label: "Vanduo visai nebėga ar bėga lėtai",
      suggestions: ["Visai nebėga", "Bėga lėtai", "Kartais užsikemša"],
    },
    {
      id: "bandymai",
      label: "Ar jau bandėte valyti (chemija, vielos spirale)",
      suggestions: ["Nebandžiau", "Bandžiau chemiją", "Bandžiau spirale"],
    },
  ],
  "santechnikas:teka-ciaupas": [
    { id: "vieta", label: "Kurioje patalpoje čiaupas", suggestions: ROOMS },
    {
      id: "kur-teka",
      label: "Iš kur teka — snapelio, po kriaukle, ar nuo sienos",
      suggestions: ["Iš snapelio", "Po kriaukle", "Nuo sienos"],
      wantsPhoto: true,
    },
    {
      id: "sprendimas",
      label: "Ar reikia taisyti esamą, ar keisti nauju maišytuvu",
      suggestions: ["Taisyti", "Keisti nauju", "Tegul meistras nusprendžia"],
    },
  ],
  "santechnikas:bega-vanduo-tualete": [
    {
      id: "tipas",
      label: "Pakabinamas su potinkiniu bakeliu ar pastatomas klozetas",
      suggestions: ["Pakabinamas", "Pastatomas", "Nežinau"],
      wantsPhoto: true,
    },
    {
      id: "simptomas",
      label: "Nuolat bėga į klozetą, ar laša ant grindų",
      suggestions: ["Bėga į klozetą", "Laša ant grindų", "Neužsipildo bakelis"],
    },
  ],
  "santechnikas:klozeto-keitimas": [
    {
      id: "tipas",
      label: "Koks klozetas montuojamas — pastatomas ar pakabinamas",
      suggestions: ["Pastatomas", "Pakabinamas", "Nežinau"],
    },
    {
      id: "turi-preke",
      label: "Ar naujas klozetas jau nupirktas",
      suggestions: ["Turiu", "Reikia nupirkti"],
    },
    {
      id: "senas",
      label: "Ar reikia išmontuoti ir išvežti seną klozetą",
      suggestions: ["Taip, išvežti", "Ne, tik sumontuoti"],
    },
  ],
  "santechnikas:boileris": [
    {
      id: "darbas",
      label: "Ko reikia boileriui",
      suggestions: ["Remontas", "Valymas", "Keitimas nauju"],
    },
    {
      id: "talpa",
      label: "Boilerio talpa litrais",
      suggestions: ["50 l", "80 l", "100 l", "Nežinau"],
      wantsPhoto: true,
    },
    {
      id: "simptomas",
      label: "Kas negerai — nešildo, laša, muša saugiklį",
      suggestions: ["Nešildo", "Laša", "Muša saugiklį"],
    },
  ],
  "santechnikas:radiatorius": [
    {
      id: "kiekis",
      label: "Kiek radiatorių reikia sutvarkyti",
      suggestions: ["1", "2", "3 ar daugiau"],
    },
    {
      id: "darbas",
      label: "Ko reikia radiatoriui",
      suggestions: ["Keisti nauju", "Pajungti", "Nuorinti / taisyti"],
    },
    {
      id: "sistema",
      label: "Centralizuotas šildymas ar individualus katilas",
      suggestions: ["Centralizuotas", "Individualus katilas", "Nežinau"],
    },
  ],
  "santechnikas:skalbimo-masinos-pajungimas": [
    {
      id: "vieta",
      label: "Kur bus statoma skalbimo mašina",
      suggestions: ["Vonioje", "Virtuvėje", "Kitur"],
    },
    {
      id: "tipas",
      label: "Skalbimo mašina laisvai pastatoma ar įmontuojama į baldus",
      suggestions: ["Laisvai pastatoma", "Įmontuojama", "Nežinau"],
    },
    {
      id: "isvadai",
      label: "Ar vandens ir nuotekų išvadai jau paruošti",
      suggestions: ["Paruošti", "Nėra išvadų", "Nežinau"],
    },
    {
      id: "papildomai",
      label: "Ar reikia išmontuoti seną mašiną",
      suggestions: ["Taip", "Ne"],
    },
    {
      id: "pristatyta",
      label: "Ar nauja mašina jau stovi toje patalpoje",
      suggestions: ["Jau vietoje", "Reikės užnešti", "Dar neatvežta"],
    },
  ],

  // --- Elektrikas ---------------------------------------------------------
  "elektrikas:nera-sroves": [
    {
      id: "mastas",
      label: "Dingo visame būste ar tik dalyje patalpų",
      suggestions: ["Visame būste", "Dalyje patalpų", "Viename lizde"],
    },
    {
      id: "skydelis",
      label: "Kokia automato būsena skydelyje",
      suggestions: ["Išsijungė ir neįsijungia", "Išsijungė, įsijungia", "Nieko neišsijungė"],
    },
    {
      id: "kaimynai",
      label: "Ar kaimynai / bendros patalpos turi elektrą",
      suggestions: ["Turi", "Neturi", "Nežinau"],
    },
  ],
  "elektrikas:kistukinis-lizdas": [
    {
      id: "darbas",
      label: "Ką reikia padaryti su lizdais",
      suggestions: ["Keisti esamą", "Įrengti naują", "Taisyti neveikiantį"],
    },
    {
      id: "kiekis",
      label: "Kiek lizdų",
      suggestions: ["1", "2–3", "4 ar daugiau"],
    },
    {
      id: "instaliacija",
      label: "Ar yra laidai naujoje vietoje, ar reikia vesti naują liniją",
      suggestions: ["Laidai yra", "Reikia naujos linijos", "Nežinau"],
    },
    { id: "sienos-tipas", label: "Sienos tipas", suggestions: WALL_TYPES },
  ],
  "elektrikas:sviestuvas": [
    {
      id: "kiekis",
      label: "Kiek šviestuvų montuoti",
      suggestions: ["1", "2–3", "4 ar daugiau"],
    },
    {
      id: "tipas",
      label: "Šviestuvo tipas — lubinis, pakabinamas, sietynas, taškiniai",
      suggestions: ["Lubinis", "Pakabinamas", "Sietynas", "Taškiniai"],
      wantsPhoto: true,
    },
    {
      id: "laidai",
      label: "Ar montavimo vietoje jau išvesti laidai",
      suggestions: ["Laidai yra", "Laidų nėra", "Nežinau"],
    },
    {
      id: "lubos",
      label: "Lubų tipas",
      suggestions: ["Įtempiamos", "Gipso kartonas", "Betonas", "Nežinau"],
    },
    {
      id: "lubu-aukstis",
      label: "Lubų aukštis",
      suggestions: ["Iki 2,7 m", "2,7–3,5 m", "Aukščiau"],
    },
  ],
  "elektrikas:jungiklis": [
    {
      id: "tipas",
      label: "Koks jungiklis",
      suggestions: ["Paprastas", "Dvigubas", "Dimeris", "Nežinau"],
    },
    {
      id: "kiekis",
      label: "Kiek jungiklių",
      suggestions: ["1", "2–3", "4 ar daugiau"],
    },
    {
      id: "problema",
      label: "Ko reikia jungikliui",
      suggestions: ["Pakeisti nauju", "Sutaisyti neveikiantį"],
    },
  ],
  "elektrikas:saugikliai-skydelis": [
    {
      id: "darbas",
      label: "Ko reikia skydeliui",
      suggestions: ["Keisti automatą", "Remontas", "Naujas skydelis"],
      wantsPhoto: true,
    },
    {
      id: "simptomas",
      label: "Kada išmuša automatą",
      suggestions: ["Įjungus techniką", "Kartą per dieną", "Nuolat"],
    },
  ],
  "elektrikas:nuotekio-rele": [
    {
      id: "darbas",
      label: "Ko reikia nuotėkio relei",
      suggestions: ["Įrengti naują", "Keisti esamą", "Taisyti esamą", "Nežinau"],
    },
    {
      id: "skydelis",
      label: "Ar skydelyje yra laisvos vietos",
      suggestions: ["Yra", "Nėra", "Nežinau"],
      wantsPhoto: true,
    },
  ],
  "elektrikas:buitines-technikos-pajungimas": [
    {
      id: "technika",
      label: "Kokia technika jungiama",
      suggestions: ["Kaitlentė", "Orkaitė", "Gartraukis", "Džiovyklė"],
    },
    {
      id: "linija",
      label: "Ar elektros linija prietaisui jau paruošta",
      suggestions: ["Viskas paruošta", "Reikia naujos linijos", "Nežinau"],
    },
  ],

  // --- Baldininkas --------------------------------------------------------
  "baldininkas:ikea-komoda-stalas": [
    {
      id: "baldu-tipas",
      label: "Kokius baldus reikia surinkti",
      suggestions: ["Komoda", "Stalas", "Spintelė", "Lentyna"],
    },
    {
      id: "kiekis",
      label: "Kiek baldų",
      suggestions: ["1 baldas", "2–3 baldai", "4 ar daugiau"],
    },
    {
      id: "instrukcija",
      label: "Ar baldai jau vietoje su visomis detalėmis",
      suggestions: ["Taip, viskas yra", "Dar neatvežti", "Trūksta detalių"],
    },
  ],
  "baldininkas:lova-sofa": [
    {
      id: "tipas",
      label: "Kokį baldą reikia surinkti",
      suggestions: ["Dvigulė lova", "Viengulė lova", "Sofa-lova", "Sofa"],
    },
    {
      id: "deze",
      label: "Ar su patalynės dėže",
      suggestions: ["Taip", "Ne", "Nežinau"],
    },
    {
      id: "senas",
      label: "Ar reikia išardyti ir išnešti seną baldą",
      suggestions: ["Taip", "Ne"],
    },
  ],
  "baldininkas:spinta-pax": [
    {
      id: "dydis",
      label: "Spintos plotis",
      suggestions: ["Iki 150 cm", "150–250 cm", "Daugiau nei 250 cm"],
    },
    {
      id: "sekcijos",
      label: "Kiek sekcijų",
      suggestions: ["1", "2", "3 ar daugiau"],
    },
    {
      id: "durys",
      label: "Durų tipas — varstomos ar slankiojančios",
      suggestions: ["Varstomos", "Slankiojančios", "Be durų"],
    },
    {
      id: "vidus",
      label: "Kiek vidaus priedų (stalčiai, kabyklos, apšvietimas)",
      suggestions: ["Nedaug", "Daug priedų", "Nežinau"],
    },
  ],
  "baldininkas:virtuves-montavimas": [
    {
      id: "spinteliu-kiekis",
      label: "Kiek spintelių iš viso",
      suggestions: ["Iki 6", "6–12", "Daugiau nei 12"],
    },
    {
      id: "technika",
      label: "Kokią techniką reikia įmontuoti",
      suggestions: ["Kaitlentė ir orkaitė", "Indaplovė", "Gartraukis", "Visa"],
    },
    {
      id: "stalvirsis",
      label: "Ar reikia pjauti stalviršį plautuvei",
      suggestions: ["Taip", "Ne", "Nežinau"],
      wantsPhoto: true,
    },
  ],
  "baldininkas:isardymas-kraustymas": [
    {
      id: "kiekis",
      label: "Kiek baldų reikia išardyti",
      suggestions: ["1–2", "3–5", "Visas butas"],
    },
    {
      id: "isvezimas",
      label: "Ar reikia išvežti ar tik išardyti",
      suggestions: ["Tik išardyti", "Išardyti ir išvežti"],
    },
  ],
  "baldininkas:lentynu-kabinimas": [
    { id: "sienos-tipas", label: "Sienos tipas", suggestions: WALL_TYPES, wantsPhoto: true },
    {
      id: "kiekis",
      label: "Kiek lentynų ar spintelių kabinti",
      suggestions: ["1", "2–3", "4 ar daugiau"],
    },
    {
      id: "svoris",
      label: "Kas bus dedama ant lentynų",
      suggestions: ["Lengva dekoracija", "Knygos / indai", "Sunkus daiktas"],
    },
    {
      id: "tvirtinimai",
      label: "Ar turite tinkamus tvirtinimus / kaiščius",
      suggestions: ["Turiu", "Neturiu", "Nežinau"],
    },
  ],
  "baldininkas:baldu-remontas": [
    {
      id: "gedimas",
      label: "Kas sugedę — vyriai, bėgeliai, fasadas, kojelės",
      suggestions: ["Vyriai", "Stalčių bėgeliai", "Fasadas", "Kita"],
      wantsPhoto: true,
    },
    {
      id: "kiekis",
      label: "Kiek vietų reikia sutaisyti",
      suggestions: ["1", "2–3", "Daugiau"],
    },
  ],

  // --- Dažytojas ----------------------------------------------------------
  "dazytojas:sienu-perdazymas": [
    {
      id: "plotas",
      label: "Kiek kambarių dažoma",
      suggestions: ["1 kambarys", "2 kambariai", "3 ar daugiau"],
    },
    {
      id: "bukle",
      label: "Kokia sienų būklė",
      suggestions: ["Lygios, paruoštos", "Yra nelygumų", "Nežinau"],
      wantsPhoto: true,
    },
    {
      id: "baldai",
      label: "Ar patalpos tuščios, ar reikia dengti baldus",
      suggestions: ["Tuščia", "Yra baldų", "Pilnai apstatyta"],
    },
    {
      id: "sluoksniai",
      label: "Kokia nauja spalva palyginti su esama",
      suggestions: ["Ta pati spalva", "Šviesesnė", "Tamsesnė"],
    },
  ],
  "dazytojas:glaistymas-dazymas": [
    {
      id: "plotas",
      label: "Kiek kambarių reikia glaistyti ir dažyti",
      suggestions: ["1 kambarys", "2 kambariai", "Visas butas"],
    },
    {
      id: "pagrindas",
      label: "Naujas tinkas, senos sienos ar po tapetų",
      suggestions: ["Naujas tinkas", "Senos sienos", "Po tapetų"],
      wantsPhoto: true,
    },
  ],
  "dazytojas:lubu-dazymas": [
    {
      id: "plotas",
      label: "Lubų plotas kvadratiniais metrais",
      suggestions: ["Iki 20 m²", "20–40 m²", "Daugiau nei 40 m²"],
    },
    {
      id: "aukstis",
      label: "Lubų aukštis",
      suggestions: ["Iki 2,7 m", "2,7–3,5 m", "Aukščiau"],
    },
    {
      id: "bukle",
      label: "Kokia lubų būklė",
      suggestions: ["Švarios", "Yra dėmių", "Yra įtrūkimų", "Yra pelėsio"],
      wantsPhoto: true,
    },
  ],
  "dazytojas:sienos-ir-lubos": [
    {
      id: "plotas",
      label: "Kambario dydis kvadratiniais metrais",
      suggestions: ["Iki 15 m²", "15–25 m²", "Daugiau"],
    },
    {
      id: "paruosimas",
      label: "Ar reikia glaistyti prieš dažant",
      suggestions: ["Tik dažyti", "Reikia glaistyti", "Nežinau"],
      wantsPhoto: true,
    },
  ],
  "dazytojas:buto-dazymas": [
    {
      id: "plotas",
      label: "Buto plotas kvadratiniais metrais",
      suggestions: ["Iki 50 m²", "50–80 m²", "Daugiau nei 80 m²"],
    },
    {
      id: "apimtis",
      label: "Dažomos tik sienos, ar ir lubos",
      suggestions: ["Sienos", "Sienos ir lubos", "Nežinau"],
    },
    {
      id: "gyvenama",
      label: "Ar bute gyvenama darbų metu",
      suggestions: ["Tuščias", "Gyvenama"],
    },
  ],
  "dazytojas:tapetu-klijavimas": [
    {
      id: "plotas",
      label: "Kiek sienų ar kambarių klijuojama",
      suggestions: ["1 siena", "1 kambarys", "Keli kambariai"],
    },
    {
      id: "tapetai",
      label: "Ar tapetai jau nupirkti",
      suggestions: ["Turiu, be rašto", "Turiu, su raštu", "Dar nepirkti"],
    },
  ],
  "dazytojas:tapetu-nuemimas-dazymas": [
    {
      id: "plotas",
      label: "Kiek kambarių",
      suggestions: ["1 kambarys", "2 kambariai", "Visas butas"],
    },
    {
      id: "sluoksniai",
      label: "Kiek tapetų sluoksnių",
      suggestions: ["Vienas sluoksnis", "Keli sluoksniai", "Nežinau"],
      wantsPhoto: true,
    },
  ],

  // --- Meistras -----------------------------------------------------------
  "meistras:duru-montavimas": [
    {
      id: "duru-tipas",
      label: "Kokios durys montuojamos",
      suggestions: ["Vidaus", "Lauko", "Slankiojančios"],
    },
    {
      id: "kiekis",
      label: "Kiek durų",
      suggestions: ["1", "2–3", "4 ar daugiau"],
    },
    {
      id: "staktos",
      label: "Ar reikia montuoti ir staktas, ar tik durų varčią",
      suggestions: ["Su staktomis", "Tik varčia", "Nežinau"],
    },
    {
      id: "senos",
      label: "Ar reikia išimti ir išvežti senas duris",
      suggestions: ["Taip", "Ne"],
    },
    {
      id: "turi-preke",
      label: "Ar naujos durys jau nupirktos",
      suggestions: ["Turiu", "Dar nepirktos"],
    },
  ],
  "meistras:duru-remontas": [
    {
      id: "duru-tipas",
      label: "Kokios durys",
      suggestions: ["Vidaus", "Šarvo", "Balkono / plastikinės", "Stumdomos"],
      wantsPhoto: true,
    },
    {
      id: "simptomas",
      label: "Kas negerai — nesidaro, braižo grindis, girgžda, nulinkusios",
      suggestions: ["Neužsidaro", "Braižo grindis", "Girgžda", "Nusėdusios"],
      wantsPhoto: true,
    },
    {
      id: "kiekis",
      label: "Kiek durų reikia sureguliuoti",
      suggestions: ["1", "2–3", "Daugiau"],
    },
  ],
  "meistras:langu-reguliavimas": [
    {
      id: "kiekis",
      label: "Kiek langų reikia sureguliuoti",
      suggestions: ["1", "2–3", "Visas butas"],
    },
    {
      id: "simptomas",
      label: "Kas negerai — pučia, neužsidaro, sugedusi rankena",
      suggestions: ["Pučia", "Neužsidaro", "Rankena", "Tarpinės"],
    },
    {
      id: "tipas",
      label: "Langų tipas — plastikiniai, mediniai, aliuminio",
      suggestions: ["Plastikiniai", "Mediniai", "Aliuminio"],
    },
  ],
  "meistras:spynu-keitimas": [
    {
      id: "duru-tipas",
      label: "Durų tipas — šarvo, vidaus, lauko medinės",
      suggestions: ["Šarvo durys", "Vidaus durys", "Lauko medinės"],
      wantsPhoto: true,
    },
    {
      id: "apimtis",
      label: "Ką reikia pakeisti",
      suggestions: ["Tik šerdelę", "Visą spyną", "Nežinau"],
      wantsPhoto: true,
    },
    {
      id: "situacija",
      label: "Ar durys atidaromos, ar spyna užstrigusi / pamestas raktas",
      suggestions: ["Atsidaro normaliai", "Užstrigusi", "Pamestas raktas"],
    },
    {
      id: "turi-preke",
      label: "Ar nauja spyna / šerdelė jau nupirkta",
      suggestions: ["Turiu", "Reikia nupirkti"],
    },
  ],
  "meistras:tv-montavimas": [
    { id: "sienos-tipas", label: "Sienos tipas", suggestions: WALL_TYPES, wantsPhoto: true },
    {
      id: "kiekis",
      label: "Kiek televizorių kabinti",
      suggestions: ["1", "2", "3 ar daugiau"],
    },
    {
      id: "istrizaine",
      label: "Televizoriaus įstrižainė coliais",
      suggestions: ["Iki 43\"", "43–55\"", "55–75\"", "Daugiau"],
    },
    {
      id: "laikiklis",
      label: "Koks laikiklis (jei jį turite)",
      suggestions: ["Turiu fiksuotą", "Turiu pasukamą", "Neturiu"],
    },
    {
      id: "rozete",
      label: "Ar toje vietoje yra rozetė",
      suggestions: ["Yra už televizoriaus", "Yra šalia", "Nėra"],
    },
    {
      id: "laidai",
      label: "Ką daryti su laidais",
      suggestions: ["Palikti matomus", "Paslėpti sienoje", "Nežinau"],
    },
  ],
  "meistras:lentynu-kabinimas": [
    { id: "sienos-tipas", label: "Sienos tipas", suggestions: WALL_TYPES, wantsPhoto: true },
    {
      id: "kiekis",
      label: "Kiek vienetų kabinti (lentynos, karnizai, veidrodžiai)",
      suggestions: ["1", "2–3", "4 ar daugiau"],
    },
    {
      id: "svoris",
      label: "Koks kabinamo daikto svoris",
      suggestions: ["Lengva", "Knygos / indai", "Sunkus veidrodis"],
    },
    {
      id: "tvirtinimai",
      label: "Ar daiktas ir tvirtinimai jau nupirkti",
      suggestions: ["Viską turiu", "Turiu daiktą, nėra tvirtinimų", "Dar nepirkta"],
    },
  ],
  "meistras:buitines-technikos-pajungimas": [
    {
      id: "technika",
      label: "Kokia technika jungiama",
      suggestions: ["Skalbyklė", "Indaplovė", "Džiovyklė", "Orkaitė"],
    },
    {
      id: "tipas",
      label: "Prietaisas laisvai pastatomas ar įmontuojamas į baldus",
      suggestions: ["Laisvai pastatomas", "Įmontuojamas", "Nežinau"],
    },
    {
      id: "isvadai",
      label: "Ar vandens ir elektros išvadai jau paruošti",
      suggestions: ["Viskas paruošta", "Trūksta išvadų", "Nežinau"],
    },
    {
      id: "senas",
      label: "Ar reikia išmontuoti seną prietaisą",
      suggestions: ["Taip", "Ne"],
    },
  ],

  // --- Valymas ------------------------------------------------------------
  "valymas:iprastas-valymas": [
    {
      id: "plotas",
      label: "Būsto plotas kvadratiniais metrais",
      suggestions: ["Iki 40 m²", "40–70 m²", "Daugiau nei 70 m²"],
    },
    {
      id: "daznumas",
      label: "Vienkartinis ar reguliarus valymas",
      suggestions: ["Vienkartinis", "Kas savaitę", "Kas dvi savaites"],
    },
    {
      id: "priemones",
      label: "Ar valymo priemonės jūsų, ar atsiveža meistras",
      suggestions: ["Turiu savo", "Tegul atsiveža"],
    },
  ],
  "valymas:generalinis-valymas": [
    {
      id: "plotas",
      label: "Būsto plotas kvadratiniais metrais",
      suggestions: ["Iki 40 m²", "40–70 m²", "Daugiau nei 70 m²"],
    },
    {
      id: "apimtis",
      label: "Ar reikia valyti techniką ir spinteles iš vidaus",
      suggestions: ["Taip, viską", "Tik virtuvėje", "Nereikia"],
    },
    {
      id: "bukle",
      label: "Kiek seniai valyta",
      suggestions: ["Neseniai", "Seniai", "Labai apleista"],
      wantsPhoto: true,
    },
  ],
  "valymas:valymas-po-remonto": [
    {
      id: "plotas",
      label: "Plotas kvadratiniais metrais",
      suggestions: ["Iki 40 m²", "40–80 m²", "Daugiau nei 80 m²"],
    },
    {
      id: "nesvarumai",
      label: "Kiek nešvarumų liko po remonto",
      suggestions: ["Tik dulkės", "Dažų dėmės", "Daug nešvarumų"],
      wantsPhoto: true,
    },
    {
      id: "langai",
      label: "Ar į darbus įeina langų valymas",
      suggestions: ["Taip", "Ne"],
    },
  ],
  "valymas:langu-valymas": [
    {
      id: "kiekis",
      label: "Kiek langų",
      suggestions: ["Iki 3", "4–6", "Daugiau nei 6"],
    },
    {
      id: "apimtis",
      label: "Ar valyti tik stiklus, ar ir rėmus su palangėmis",
      suggestions: ["Su rėmais", "Tik stiklai"],
    },
    {
      id: "pasiekiamumas",
      label: "Ar visi langai pasiekiami iš vidaus",
      suggestions: ["Visi pasiekiami", "Yra balkono langų", "Sunkiai pasiekiami"],
    },
  ],
  "valymas:minkstu-baldu-valymas": [
    {
      id: "baldai",
      label: "Kokius baldus reikia valyti",
      suggestions: ["Sofa", "Kampinė sofa", "Fotelis", "Čiužinys"],
    },
    {
      id: "demes",
      label: "Kokios dėmės ar kvapai",
      suggestions: ["Nėra konkrečių", "Gyvūnų kvapas", "Konkrečios dėmės"],
      wantsPhoto: true,
    },
  ],
  "valymas:kilimu-valymas": [
    {
      id: "kiekis",
      label: "Kiek kilimų",
      suggestions: ["1 kilimas", "2–3 kilimai", "Kiliminė danga"],
    },
    {
      id: "demes",
      label: "Kokios dėmės ar kvapai kilimuose",
      suggestions: ["Nėra konkrečių", "Yra dėmių", "Gyvūnų kvapas"],
      wantsPhoto: true,
    },
  ],
  "valymas:valymas-po-nuomininku": [
    {
      id: "plotas",
      label: "Būsto plotas kvadratiniais metrais",
      suggestions: ["Iki 40 m²", "40–70 m²", "Daugiau nei 70 m²"],
    },
    {
      id: "bukle",
      label: "Kokia būsto būklė",
      suggestions: ["Įprasta", "Apleista", "Labai apleista"],
      wantsPhoto: true,
    },
    {
      id: "daiktai",
      label: "Ar liko daiktų, kuriuos reikia išvežti",
      suggestions: ["Tuščia", "Šiek tiek liko", "Daug daiktų"],
    },
  ],

  // --- Sodas --------------------------------------------------------------
  "sodas:vejos-pjovimas": [
    {
      id: "plotas",
      label: "Vejos plotas arais arba kvadratiniais metrais",
      suggestions: ["Iki 5 arų", "5–10 arų", "Daugiau nei 10 arų"],
    },
    {
      id: "zoles-aukstis",
      label: "Kokio aukščio žolė",
      suggestions: ["Žema, neseniai pjauta", "Aukšta", "Labai apžėlusi"],
      wantsPhoto: true,
    },
    {
      id: "isvezimas",
      label: "Ar reikia išvežti nupjautą žolę",
      suggestions: ["Taip", "Ne, palikti"],
    },
  ],
  "sodas:medziu-genejimas-pjovimas": [
    {
      id: "kiekis",
      label: "Kiek medžių",
      suggestions: ["1 medis", "2–5 medžiai", "Daugiau"],
      wantsPhoto: true,
    },
    {
      id: "medziu-aukstis",
      label: "Kokio aukščio medžiai",
      suggestions: ["Iki 5 m", "5–10 m", "Aukštesni nei 10 m"],
    },
    {
      id: "darbas",
      label: "Genėjimas ar visiškas nupjovimas",
      suggestions: ["Genėti", "Nupjauti", "Ir tai, ir tai"],
    },
    {
      id: "pavojus",
      label: "Ar medis auga šalia pastato, laidų ar tvoros",
      suggestions: ["Laisvoje vietoje", "Šalia pastato", "Šalia laidų"],
    },
    {
      id: "isvezimas",
      label: "Ar reikia išvežti šakas",
      suggestions: ["Taip", "Ne"],
    },
  ],
  "sodas:apleisto-sklypo-tvarkymas": [
    {
      id: "plotas",
      label: "Sklypo plotas arais",
      suggestions: ["Iki 6 arų", "6–15 arų", "Daugiau nei 15 arų"],
    },
    {
      id: "bukle",
      label: "Kas auga — žolė, krūmai, savaiminiai medžiai",
      suggestions: ["Tik aukšta žolė", "Žolė ir krūmai", "Su medžiais"],
      wantsPhoto: true,
    },
    {
      id: "isvezimas",
      label: "Ar reikia išvežti atliekas",
      suggestions: ["Taip", "Ne"],
    },
  ],
  "sodas:gyvatvoriu-karpymas": [
    {
      id: "ilgis",
      label: "Gyvatvorės ilgis metrais",
      suggestions: ["Iki 15 m", "15–40 m", "Daugiau nei 40 m"],
    },
    {
      id: "rusis",
      label: "Kokia gyvatvorė (tujos, skroblai, ligustrai)",
      suggestions: ["Tujos", "Skroblai", "Kita"],
      wantsPhoto: true,
    },
    {
      id: "isvezimas",
      label: "Ar reikia išvežti nukirptas šakas",
      suggestions: ["Taip", "Ne"],
    },
  ],
  "sodas:sniego-valymas": [
    {
      id: "plotas",
      label: "Valomas plotas — kiemas, takai, įvažiavimas",
      suggestions: ["Takai", "Įvažiavimas", "Visas kiemas"],
    },
    {
      id: "daznumas",
      label: "Vienkartinis ar per visą sezoną",
      suggestions: ["Vienkartinis", "Visą sezoną"],
    },
  ],
  "sodas:vaismedziu-genejimas": [
    {
      id: "kiekis",
      label: "Kiek vaismedžių",
      suggestions: ["1–3", "4–8", "Daugiau nei 8"],
      wantsPhoto: true,
    },
    {
      id: "bukle",
      label: "Ar seniai genėti",
      suggestions: ["Genėti kasmet", "Seniai negenėti", "Niekada"],
    },
  ],
  "sodas:kelmu-frezavimas": [
    {
      id: "kiekis",
      label: "Kiek kelmų",
      suggestions: ["1 kelmas", "2–4 kelmai", "Daugiau"],
      wantsPhoto: true,
    },
    {
      id: "skersmuo",
      label: "Koks storiausio kelmo skersmuo",
      suggestions: ["Iki 30 cm", "30–50 cm", "Daugiau nei 50 cm"],
    },
    {
      id: "privaziavimas",
      label: "Ar galima privažiuoti technika prie kelmų",
      suggestions: ["Galima", "Sunkiai", "Negalima"],
    },
  ],
};

/** Used for the `kiti` catch-all and any job without a specific checklist. */
export const categoryFallbackFacts: Record<CategoryId, JobFact[]> = {
  santechnikas: [
    { id: "problema", label: "Kas tiksliai negerai", wantsPhoto: true },
    { id: "vieta", label: "Kurioje patalpoje", suggestions: ROOMS },
    { id: "trukme", label: "Kiek laiko tęsiasi problema" },
  ],
  elektrikas: [
    { id: "problema", label: "Kas tiksliai negerai", wantsPhoto: true },
    { id: "vieta", label: "Kurioje patalpoje", suggestions: ROOMS },
    { id: "saugumas", label: "Ar yra kibirkščiavimo ar degėsių kvapo" },
  ],
  baldininkas: [
    { id: "baldas", label: "Koks tai baldas", wantsPhoto: true },
    { id: "darbas", label: "Ką su juo reikia padaryti" },
    { id: "kiekis", label: "Kiek baldų arba vienetų" },
  ],
  dazytojas: [
    { id: "darbas", label: "Kokie dažymo ar apdailos darbai reikalingi", wantsPhoto: true },
    { id: "plotas", label: "Apytikslis plotas kvadratiniais metrais" },
  ],
  meistras: [
    { id: "darbas", label: "Kokį darbą reikia atlikti", wantsPhoto: true },
    { id: "kiekis", label: "Kiek vienetų ar vietų" },
  ],
  valymas: [
    { id: "darbas", label: "Ką reikia išvalyti", wantsPhoto: true },
    { id: "plotas", label: "Plotas kvadratiniais metrais arba vienetų kiekis" },
  ],
  sodas: [
    { id: "darbas", label: "Kokie lauko darbai reikalingi", wantsPhoto: true },
    { id: "plotas", label: "Sklypo plotas arais arba vienetų kiekis" },
  ],
  nezinau: [
    { id: "problema", label: "Kas nutiko", wantsPhoto: true },
    { id: "vieta", label: "Kurioje būsto vietoje tai yra", suggestions: ROOMS },
    { id: "trukme", label: "Kiek laiko tęsiasi problema" },
  ],
};

/**
 * Facts to collect for a request, deduped by id. Job-specific facts come first
 * so the model asks the discriminating questions before the generic ones.
 *
 * Job facts are namespaced as `${problemId}.${factId}` so selecting several
 * jobs in one category (e.g. surinkimas + išardymas + remontas) does not
 * collapse shared keys like `kiekis` into a single question.
 */
export function getRequiredFacts(
  categoryId: string,
  problemIds: string[],
): JobFact[] {
  const collected: JobFact[] = [];
  const seen = new Set<string>();
  const multi = problemIds.length > 1;

  const push = (fact: JobFact) => {
    if (seen.has(fact.id)) return;
    seen.add(fact.id);
    collected.push(fact);
  };

  for (const problemId of problemIds) {
    const facts = jobFacts[`${categoryId}:${problemId}`];
    if (!facts) continue;
    const problemLabel = getProblem(categoryId, problemId)?.label;
    for (const fact of facts) {
      push({
        ...fact,
        id: `${problemId}.${fact.id}`,
        messageKey: `jobs.${categoryId}.${problemId}.${fact.id}`,
        label:
          multi && problemLabel ? `${problemLabel}: ${fact.label}` : fact.label,
      });
    }
  }

  if (!collected.length) {
    const fallback = categoryFallbackFacts[categoryId as CategoryId];
    if (fallback) {
      for (const fact of fallback) {
        push({ ...fact, messageKey: `fallback.${categoryId}.${fact.id}` });
      }
    }
  }

  if (accessHeavyCategories.has(categoryId as CategoryId)) {
    for (const fact of accessFacts) {
      push({ ...fact, messageKey: `access.${fact.id}` });
    }
  }

  return collected;
}

export function factMessageKeys(category: string, factKey: string): string[] {
  return factKey.includes(".")
    ? [`jobs.${category}.${factKey}`]
    : [`fallback.${category}.${factKey}`, `access.${factKey}`];
}

export function allJobFactEntries(): { messageKey: string; fact: JobFact }[] {
  const entries: { messageKey: string; fact: JobFact }[] = [];

  for (const [jobKey, facts] of Object.entries(jobFacts)) {
    const [categoryId, problemId] = jobKey.split(":");
    for (const fact of facts) {
      entries.push({
        messageKey: `jobs.${categoryId}.${problemId}.${fact.id}`,
        fact,
      });
    }
  }
  for (const [categoryId, facts] of Object.entries(categoryFallbackFacts)) {
    for (const fact of facts) {
      entries.push({ messageKey: `fallback.${categoryId}.${fact.id}`, fact });
    }
  }
  for (const fact of accessFacts) {
    entries.push({ messageKey: `access.${fact.id}`, fact });
  }

  return entries;
}
