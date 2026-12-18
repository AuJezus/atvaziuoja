export type CategoryId =
  | "santechnikas"
  | "elektrikas"
  | "baldininkas"
  | "dazytojas"
  | "meistras"
  | "valymas"
  | "sodas"
  | "nezinau";

export type DurationUnit = "hours" | "days";

export type CatalogProblem = {
  id: string;
  label: string;
  priceFrom?: number;
  priceTo?: number;
  durationFrom?: number;
  durationTo?: number;
  durationUnit?: DurationUnit;
};

export type Category = {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  problems: CatalogProblem[];
};

/** Working-hours arrival window (inclusive start, exclusive end conceptually 07–18). */
export const WORK_HOUR_START = 7;
export const WORK_HOUR_END = 18;

/** Catch-all problem id used when the job is outside the popular list. */
export const CATCH_ALL_PROBLEM_ID = "kiti";

export function isCatchAllProblem(id: string) {
  return id === CATCH_ALL_PROBLEM_ID || id === "nezinau";
}

export function needsProblemDescription(
  categoryId: string,
  problemIds: string[],
) {
  return (
    categoryId === "nezinau" || problemIds.some((id) => isCatchAllProblem(id))
  );
}

/**
 * Popular problems + labor price bands for Vilnius private homes.
 * Trailing `kiti` is the less-common catch-all (no estimate until described).
 *
 * Bands re-checked 2026-12-18. The first version copied the paslaugos.lt
 * category tables, which are "from" prices and sat below what a visit costs.
 * A band is now what one visit for that job realistically costs:
 * - floor: listed Vilnius hourly rates (handyman 20–40 €/h, plumber 25–45,
 *   electrician 30–50; paslaugos.lt listings, urbanfix.lt/kainos) times a
 *   one-hour minimum with travel, so no job starts under 25–30 €.
 * - per-job ranges: urbanfix.lt/kainos/* (tap 30–80, toilet 60–180, radiator
 *   80–200, light 25–70, PAX 60–180, kitchen 200–700, interior door 80–200),
 *   santechnikasvilnius.lt/kainos (tap from 50, toilet from 80, washing
 *   machine from 70), statybuapzvalga.lt 2026 tables, paslaugos.lt tables as
 *   the low end.
 * - cleaning: 2–3 €/m² listings for a deep clean, svarosinvazija.lt flat-size
 *   table, and our first real fixer quote (250–300 € for a move-out clean
 *   with windows and a sofa in a 40 m² flat).
 * - painting and garden bands matched the market and were left as they were.
 * Details that still hold from 2026-12-17: window adjustment 5–10 € a window
 * plus a 15 € call-out, gaskets about 3 €/m + VAT, door unlocking from 30 €
 * in working hours (paslaugos.lt listings).
 */
export const categories: Category[] = [
  {
    id: "santechnikas",
    label: "Santechnikas",
    shortLabel: "Santechnika",
    description: "Čiaupai, kanalizacija, boileris",
    problems: [
      {
        id: "uzsikimusi-kanalizacija",
        label: "Užsikimšusi kanalizacija",
        priceFrom: 50,
        priceTo: 120,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "teka-ciaupas",
        label: "Teka / laša čiaupas",
        priceFrom: 35,
        priceTo: 70,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "bega-vanduo-tualete",
        label: "Bėga vanduo tualete",
        priceFrom: 40,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "klozeto-keitimas",
        label: "Klozeto keitimas",
        priceFrom: 60,
        priceTo: 130,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "boileris",
        label: "Boilerio problema",
        priceFrom: 50,
        priceTo: 130,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "radiatorius",
        label: "Radiatoriaus problema",
        priceFrom: 40,
        priceTo: 100,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "skalbimo-masinos-pajungimas",
        label: "Skalbimo mašinos pajungimas",
        priceFrom: 35,
        priceTo: 70,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "maisytuvo-keitimas",
        label: "Maišytuvo keitimas",
        priceFrom: 40,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "indaploves-pajungimas",
        label: "Indaplovės pajungimas",
        priceFrom: 35,
        priceTo: 75,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "radiatoriaus-keitimas",
        label: "Radiatoriaus keitimas / montavimas",
        priceFrom: 80,
        priceTo: 180,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "vonios-silikonavimas",
        label: "Vonios siūlių silikonavimas",
        priceFrom: 40,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      { id: "kiti", label: "Kiti santechnikos darbai" },
    ],
  },
  {
    id: "elektrikas",
    label: "Elektrikas",
    shortLabel: "Elektra",
    description: "Lizdai, šviestuvai, saugikliai",
    problems: [
      {
        id: "nera-sroves",
        label: "Nėra srovės / gedimas",
        priceFrom: 50,
        priceTo: 120,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "kistukinis-lizdas",
        label: "Kištukinis lizdas",
        priceFrom: 25,
        priceTo: 50,
        durationFrom: 0.5,
        durationTo: 1.5,
        durationUnit: "hours",
      },
      {
        id: "sviestuvas",
        label: "Šviestuvo montavimas",
        priceFrom: 30,
        priceTo: 70,
        durationFrom: 0.5,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "jungiklis",
        label: "Jungiklis",
        priceFrom: 25,
        priceTo: 45,
        durationFrom: 0.5,
        durationTo: 1,
        durationUnit: "hours",
      },
      {
        id: "saugikliai-skydelis",
        label: "Saugikliai / skydelis",
        priceFrom: 50,
        priceTo: 200,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "nuotekio-rele",
        label: "Nuotėkio relė",
        priceFrom: 35,
        priceTo: 70,
        durationFrom: 0.5,
        durationTo: 1.5,
        durationUnit: "hours",
      },
      {
        id: "buitines-technikos-pajungimas",
        label: "Buitinės technikos elektros pajungimas",
        priceFrom: 40,
        priceTo: 100,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "kaitlentes-orkaites-pajungimas",
        label: "Kaitlentės / orkaitės pajungimas",
        priceFrom: 35,
        priceTo: 70,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      { id: "kiti", label: "Kiti elektros darbai" },
    ],
  },
  {
    id: "baldininkas",
    label: "Baldininkas",
    shortLabel: "Baldai",
    description: "Surinkimas, remontas, spintos",
    problems: [
      {
        id: "ikea-komoda-stalas",
        label: "IKEA / gamyklinių baldų surinkimas",
        priceFrom: 30,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "lova-sofa",
        label: "Lovos / sofos surinkimas",
        priceFrom: 40,
        priceTo: 90,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "spinta-pax",
        label: "Spintos surinkimas (PAX ir pan.)",
        priceFrom: 60,
        priceTo: 180,
        durationFrom: 2,
        durationTo: 5,
        durationUnit: "hours",
      },
      {
        id: "virtuves-montavimas",
        label: "Virtuvės baldų montavimas",
        priceFrom: 200,
        priceTo: 700,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "days",
      },
      {
        id: "isardymas-kraustymas",
        label: "Baldų išardymas kraustantis",
        priceFrom: 30,
        priceTo: 90,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "lentynu-kabinimas",
        label: "Lentynų / spintelių kabinimas",
        priceFrom: 30,
        priceTo: 70,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "baldu-remontas",
        label: "Baldų remontas (vyriai, fasadai)",
        priceFrom: 35,
        priceTo: 90,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      { id: "kiti", label: "Kiti baldų darbai" },
    ],
  },
  {
    id: "dazytojas",
    label: "Dažytojas",
    shortLabel: "Dažymas",
    description: "Sienos, lubos, apdaila",
    problems: [
      {
        id: "sienu-perdazymas",
        label: "Sienų perdažymas",
        priceFrom: 150,
        priceTo: 500,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "days",
      },
      {
        id: "glaistymas-dazymas",
        label: "Sienų glaistymas ir dažymas",
        priceFrom: 400,
        priceTo: 1400,
        durationFrom: 2,
        durationTo: 5,
        durationUnit: "days",
      },
      {
        id: "lubu-dazymas",
        label: "Lubų dažymas",
        priceFrom: 80,
        priceTo: 350,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "days",
      },
      {
        id: "sienos-ir-lubos",
        label: "Kambario sienų ir lubų dažymas",
        priceFrom: 250,
        priceTo: 700,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "days",
      },
      {
        id: "buto-dazymas",
        label: "Buto dažymas (keli kambariai)",
        priceFrom: 700,
        priceTo: 2200,
        durationFrom: 3,
        durationTo: 7,
        durationUnit: "days",
      },
      {
        id: "tapetu-klijavimas",
        label: "Tapetų klijavimas",
        priceFrom: 150,
        priceTo: 450,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "days",
      },
      {
        id: "tapetu-nuemimas-dazymas",
        label: "Tapetų nuėmimas ir sienų dažymas",
        priceFrom: 250,
        priceTo: 800,
        durationFrom: 2,
        durationTo: 4,
        durationUnit: "days",
      },
      { id: "kiti", label: "Kiti dažymo darbai" },
    ],
  },
  {
    id: "meistras",
    label: "Meistras",
    shortLabel: "Meistras",
    description: "Bendri remonto darbai",
    problems: [
      {
        id: "duru-montavimas",
        label: "Durų montavimas",
        priceFrom: 80,
        priceTo: 180,
        durationFrom: 2,
        durationTo: 4,
        durationUnit: "hours",
      },
      {
        id: "duru-remontas",
        label: "Durų remontas / reguliavimas",
        priceFrom: 35,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "langu-reguliavimas",
        label: "Langų reguliavimas (žiema–vasara)",
        priceFrom: 30,
        priceTo: 70,
        durationFrom: 0.5,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "spynu-keitimas",
        label: "Spynų keitimas",
        priceFrom: 35,
        priceTo: 90,
        durationFrom: 0.5,
        durationTo: 1.5,
        durationUnit: "hours",
      },
      {
        id: "tv-montavimas",
        label: "TV montavimas",
        priceFrom: 35,
        priceTo: 80,
        durationFrom: 0.5,
        durationTo: 1.5,
        durationUnit: "hours",
      },
      {
        id: "lentynu-kabinimas",
        label: "Lentynų, karnizų, veidrodžių kabinimas",
        priceFrom: 30,
        priceTo: 70,
        durationFrom: 0.5,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "buitines-technikos-pajungimas",
        label: "Buitinės technikos pajungimas (meistras)",
        priceFrom: 35,
        priceTo: 70,
        durationFrom: 0.5,
        durationTo: 1.5,
        durationUnit: "hours",
      },
      {
        id: "langu-remontas",
        label: "Langų remontas (rankenos, furnitūra)",
        priceFrom: 30,
        priceTo: 80,
        durationFrom: 0.5,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "langu-tarpiniu-keitimas",
        label: "Langų tarpinių keitimas",
        priceFrom: 35,
        priceTo: 100,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "duru-atrakinimas",
        label: "Durų atrakinimas (užsitrenkė, stringa)",
        priceFrom: 35,
        priceTo: 90,
        durationFrom: 0.5,
        durationTo: 1,
        durationUnit: "hours",
      },
      {
        id: "gartraukio-montavimas",
        label: "Gartraukio montavimas",
        priceFrom: 35,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      {
        id: "zaliuziu-roletu-montavimas",
        label: "Žaliuzių / roletų montavimas",
        priceFrom: 30,
        priceTo: 70,
        durationFrom: 1,
        durationTo: 2,
        durationUnit: "hours",
      },
      { id: "kiti", label: "Kiti meistro darbai" },
    ],
  },
  {
    id: "valymas",
    label: "Valymas",
    shortLabel: "Valymas",
    description: "Namų ir generalinis valymas",
    problems: [
      {
        id: "iprastas-valymas",
        label: "Įprastas / periodinis valymas",
        priceFrom: 50,
        priceTo: 100,
        durationFrom: 2,
        durationTo: 4,
        durationUnit: "hours",
      },
      {
        id: "generalinis-valymas",
        label: "Generalinis valymas",
        priceFrom: 110,
        priceTo: 260,
        durationFrom: 4,
        durationTo: 8,
        durationUnit: "hours",
      },
      {
        id: "valymas-po-remonto",
        label: "Valymas po remonto",
        priceFrom: 140,
        priceTo: 350,
        durationFrom: 0.5,
        durationTo: 1,
        durationUnit: "days",
      },
      {
        id: "langu-valymas",
        label: "Langų valymas",
        priceFrom: 40,
        priceTo: 100,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "minkstu-baldu-valymas",
        label: "Minkštų baldų cheminis valymas",
        priceFrom: 40,
        priceTo: 120,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "kilimu-valymas",
        label: "Kilimų / kiliminės dangos valymas",
        priceFrom: 30,
        priceTo: 100,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "valymas-po-nuomininku",
        label: "Valymas po nuomininkų / išsikraustymo",
        priceFrom: 110,
        priceTo: 260,
        durationFrom: 4,
        durationTo: 8,
        durationUnit: "hours",
      },
      { id: "kiti", label: "Kiti valymo darbai" },
    ],
  },
  {
    id: "sodas",
    label: "Sodas / laukas",
    shortLabel: "Sodas",
    description: "Veja, medžiai, lauko darbai",
    problems: [
      {
        id: "vejos-pjovimas",
        label: "Vejos / žolės pjovimas",
        priceFrom: 40,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "medziu-genejimas-pjovimas",
        label: "Medžių genėjimas / pjovimas",
        priceFrom: 60,
        priceTo: 200,
        durationFrom: 2,
        durationTo: 6,
        durationUnit: "hours",
      },
      {
        id: "apleisto-sklypo-tvarkymas",
        label: "Apleisto sklypo tvarkymas",
        priceFrom: 100,
        priceTo: 350,
        durationFrom: 4,
        durationTo: 8,
        durationUnit: "hours",
      },
      {
        id: "gyvatvoriu-karpymas",
        label: "Gyvatvorių kirpimas",
        priceFrom: 50,
        priceTo: 160,
        durationFrom: 2,
        durationTo: 5,
        durationUnit: "hours",
      },
      {
        id: "sniego-valymas",
        label: "Sniego valymas",
        priceFrom: 30,
        priceTo: 80,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      {
        id: "vaismedziu-genejimas",
        label: "Vaismedžių genėjimas",
        priceFrom: 40,
        priceTo: 120,
        durationFrom: 2,
        durationTo: 4,
        durationUnit: "hours",
      },
      {
        id: "kelmu-frezavimas",
        label: "Kelmų frezavimas",
        priceFrom: 40,
        priceTo: 150,
        durationFrom: 1,
        durationTo: 3,
        durationUnit: "hours",
      },
      { id: "kiti", label: "Kiti sodo / lauko darbai" },
    ],
  },
  {
    id: "nezinau",
    label: "Nežinau / kita",
    shortLabel: "Kita",
    description: "Padėsime nustatyti, kas reikia",
    problems: [{ id: "nezinau", label: "Nežinau tikslios problemos" }],
  },
];

export const urgencyOptions = [
  { id: "skubu", label: "Skubu", hint: "Kuo greičiau" },
  { id: "siandien", label: "Šiandien", hint: "Dar šiandien" },
  { id: "planuojama", label: "Planuojama", hint: "Pasirinksiu laiką" },
] as const;

export type UrgencyId = (typeof urgencyOptions)[number]["id"];

/** Arrival windows within 07:00–18:00 working hours. */
export const timeWindows = [
  { id: "rytas", label: "Rytas (7–10)", from: "07:00", to: "10:00" },
  { id: "priespietis", label: "Priešpietis (10–13)", from: "10:00", to: "13:00" },
  { id: "popiet", label: "Popietė (13–16)", from: "13:00", to: "16:00" },
  { id: "pavakarys", label: "Pavakarys (16–18)", from: "16:00", to: "18:00" },
  { id: "betkada", label: "Bet kuriuo metu (7–18)", from: "07:00", to: "18:00" },
  { id: "custom", label: "Pasirinkti intervalą", from: "", to: "" },
] as const;

export type TimeWindowId = (typeof timeWindows)[number]["id"];

export const cancelReasons = [
  { id: "persigalvojau", label: "Persigalvojau" },
  { id: "radau-pats", label: "Radau meistrą pats" },
  { id: "netinka-laikas", label: "Netinka laikas" },
  { id: "kita", label: "Kita" },
] as const;

export function getCategory(id: string) {
  return categories.find((c) => c.id === id);
}

export function getProblem(
  categoryId: string,
  problemId: string,
): CatalogProblem | undefined {
  return getCategory(categoryId)?.problems.find((p) => p.id === problemId);
}

/** SEO-indexable jobs for a category (excludes catch-alls). */
export function publicProblems(categoryId: string): CatalogProblem[] {
  return (
    getCategory(categoryId)?.problems.filter(
      (problem) => !isCatchAllProblem(problem.id),
    ) ?? []
  );
}

export function isPublicProblem(categoryId: string, problemId: string) {
  return publicProblems(categoryId).some((problem) => problem.id === problemId);
}

export function getProblemLabels(categoryId: string, problemIds: string[]) {
  const category = getCategory(categoryId);
  if (!category) return problemIds;
  return problemIds.map(
    (id) => category.problems.find((p) => p.id === id)?.label ?? id,
  );
}

export const statusLabels: Record<string, string> = {
  new: "Priimta",
  reviewing: "Ieškome meistro",
  confirmed: "Patvirtinta",
  done: "Atlikta",
  cancelled: "Atšaukta",
};

/** Half-hour slots from WORK_HOUR_START to WORK_HOUR_END inclusive of start. */
export function workingHourSlots(stepMinutes = 30): string[] {
  const slots: string[] = [];
  for (
    let minutes = WORK_HOUR_START * 60;
    minutes <= WORK_HOUR_END * 60;
    minutes += stepMinutes
  ) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return slots;
}
