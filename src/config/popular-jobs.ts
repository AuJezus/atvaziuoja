/** High-intent jobs for home + hub internal linking. */
export const popularJobs: { categoryId: string; problemId: string }[] = [
  { categoryId: "santechnikas", problemId: "uzsikimusi-kanalizacija" },
  { categoryId: "santechnikas", problemId: "teka-ciaupas" },
  { categoryId: "elektrikas", problemId: "nera-sroves" },
  { categoryId: "elektrikas", problemId: "kistukinis-lizdas" },
  { categoryId: "baldininkas", problemId: "ikea-komoda-stalas" },
  { categoryId: "dazytojas", problemId: "sienu-perdazymas" },
  { categoryId: "meistras", problemId: "spynu-keitimas" },
  { categoryId: "meistras", problemId: "tv-montavimas" },
  { categoryId: "valymas", problemId: "generalinis-valymas" },
  { categoryId: "sodas", problemId: "vejos-pjovimas" },
];

/** Top problems shown under each category on the services hub. */
export const hubProblemsByCategory: Record<string, string[]> = {
  santechnikas: [
    "uzsikimusi-kanalizacija",
    "teka-ciaupas",
    "bega-vanduo-tualete",
    "boileris",
  ],
  elektrikas: [
    "nera-sroves",
    "kistukinis-lizdas",
    "sviestuvas",
    "saugikliai-skydelis",
  ],
  baldininkas: [
    "ikea-komoda-stalas",
    "spinta-pax",
    "virtuves-montavimas",
    "lova-sofa",
  ],
  dazytojas: [
    "sienu-perdazymas",
    "glaistymas-dazymas",
    "buto-dazymas",
    "tapetu-klijavimas",
  ],
  meistras: [
    "spynu-keitimas",
    "tv-montavimas",
    "duru-montavimas",
    "langu-reguliavimas",
  ],
  valymas: [
    "iprastas-valymas",
    "generalinis-valymas",
    "valymas-po-remonto",
    "langu-valymas",
  ],
  sodas: [
    "vejos-pjovimas",
    "medziu-genejimas-pjovimas",
    "gyvatvoriu-karpymas",
    "sniego-valymas",
  ],
};
