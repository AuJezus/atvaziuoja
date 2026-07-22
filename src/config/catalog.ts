export type CategoryId =
  | "santechnikas"
  | "elektrikas"
  | "baldininkas"
  | "dazytojas"
  | "meistras"
  | "valymas"
  | "sodas"
  | "nezinau";

export type Category = {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  problems: { id: string; label: string }[];
};

export const categories: Category[] = [
  {
    id: "santechnikas",
    label: "Santechnikas",
    shortLabel: "Santechnika",
    description: "Čiaupai, kanalizacija, boileris",
    problems: [
      { id: "teka-ciaupas", label: "Teka čiaupas" },
      { id: "uzsikimses", label: "Užsikimšusi kanalizacija" },
      { id: "tualetas", label: "Tualeto problema" },
      { id: "boileris", label: "Boileris / vandens šildytuvas" },
      { id: "radiatorius", label: "Radiatorius / šildymas" },
      { id: "nezinau", label: "Nežinau tikslios problemos" },
    ],
  },
  {
    id: "elektrikas",
    label: "Elektrikas",
    shortLabel: "Elektra",
    description: "Lizdai, šviestuvai, saugikliai",
    problems: [
      { id: "nera-sroves", label: "Nėra srovės" },
      { id: "lizdas", label: "Kištukinis lizdas" },
      { id: "sviestuvas", label: "Šviestuvas" },
      { id: "saugikliai", label: "Saugikliai / skydelis" },
      { id: "nezinau", label: "Nežinau tikslios problemos" },
    ],
  },
  {
    id: "baldininkas",
    label: "Baldininkas",
    shortLabel: "Baldai",
    description: "Surinkimas, remontas, spintos",
    problems: [
      { id: "surinkimas", label: "Baldų surinkimas" },
      { id: "remontas", label: "Baldų remontas" },
      { id: "spintos", label: "Spintos / lentynos" },
      { id: "virtuve", label: "Virtuvės baldai" },
      { id: "nezinau", label: "Nežinau tikslios problemos" },
    ],
  },
  {
    id: "dazytojas",
    label: "Dažytojas",
    shortLabel: "Dažymas",
    description: "Sienos, lubos, apdaila",
    problems: [
      { id: "sienos", label: "Sienų dažymas" },
      { id: "lubos", label: "Lubų dažymas" },
      { id: "tapetai", label: "Tapetai" },
      { id: "apdaila", label: "Apdailos darbai" },
      { id: "nezinau", label: "Nežinau tikslios problemos" },
    ],
  },
  {
    id: "meistras",
    label: "Meistras",
    shortLabel: "Meistras",
    description: "Bendri remonto darbai",
    problems: [
      { id: "durys", label: "Durys / spynos" },
      { id: "langai", label: "Langai" },
      { id: "lentynos", label: "Montavimas / lentynos" },
      { id: "smulkus", label: "Smulkūs remonto darbai" },
      { id: "nezinau", label: "Nežinau tikslios problemos" },
    ],
  },
  {
    id: "valymas",
    label: "Valymas",
    shortLabel: "Valymas",
    description: "Namų ir generalinis valymas",
    problems: [
      { id: "regularus", label: "Įprastas valymas" },
      { id: "generalinis", label: "Generalinis valymas" },
      { id: "po-remonto", label: "Po remonto" },
      { id: "langai-valymas", label: "Langų valymas" },
      { id: "nezinau", label: "Nežinau tikslios problemos" },
    ],
  },
  {
    id: "sodas",
    label: "Sodas / laukas",
    shortLabel: "Sodas",
    description: "Veja, medžiai, lauko darbai",
    problems: [
      { id: "veja", label: "Vejos pjovimas" },
      { id: "genejimas", label: "Genėjimas" },
      { id: "valymas-laukas", label: "Lauko tvarkymas" },
      { id: "sniego", label: "Sniego valymas" },
      { id: "nezinau", label: "Nežinau tikslios problemos" },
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

export const timeWindows = [
  { id: "rytas", label: "Rytas (8–12)" },
  { id: "diena", label: "Diena (12–17)" },
  { id: "vakaras", label: "Vakaras (17–21)" },
  { id: "betkada", label: "Bet kuriuo metu" },
] as const;

export const cancelReasons = [
  { id: "persigalvojau", label: "Persigalvojau" },
  { id: "radau-pats", label: "Radau meistrą pats" },
  { id: "netinka-laikas", label: "Netinka laikas" },
  { id: "kita", label: "Kita" },
] as const;

export function getCategory(id: string) {
  return categories.find((c) => c.id === id);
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
