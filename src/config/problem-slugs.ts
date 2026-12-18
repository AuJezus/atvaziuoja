// Type-only: next.config.ts imports this and cannot resolve "@/" at runtime.
import type { Locale } from "@/i18n/routing";
import type { PublicCategoryId } from "@/config/category-slugs";

export type ProblemSlugKey = `${PublicCategoryId}.${string}`;

export const problemSlugs: Record<
  ProblemSlugKey,
  Record<Locale, string>
> = {
  "santechnikas.uzsikimusi-kanalizacija": {
    lt: "uzsikimusi-kanalizacija",
    en: "clogged-drain",
    ru: "засор-канализации",
  },
  "santechnikas.teka-ciaupas": {
    lt: "teka-ciaupas",
    en: "leaking-tap",
    ru: "течет-кран",
  },
  "santechnikas.bega-vanduo-tualete": {
    lt: "bega-vanduo-tualete",
    en: "running-toilet",
    ru: "течет-вода-в-унитазе",
  },
  "santechnikas.klozeto-keitimas": {
    lt: "klozeto-keitimas",
    en: "toilet-replacement",
    ru: "замена-унитаза",
  },
  "santechnikas.boileris": {
    lt: "boileris",
    en: "boiler-repair",
    ru: "ремонт-бойлера",
  },
  "santechnikas.radiatorius": {
    lt: "radiatorius",
    en: "radiator-repair",
    ru: "ремонт-радиатора",
  },
  "santechnikas.skalbimo-masinos-pajungimas": {
    lt: "skalbimo-masinos-pajungimas",
    en: "washing-machine-hookup",
    ru: "подключение-стиральной-машины",
  },
  "elektrikas.nera-sroves": {
    lt: "nera-sroves",
    en: "no-power",
    ru: "нет-электричества",
  },
  "elektrikas.kistukinis-lizdas": {
    lt: "kistukinis-lizdas",
    en: "socket-outlet",
    ru: "розетка",
  },
  "elektrikas.sviestuvas": {
    lt: "sviestuvas",
    en: "light-fixture-install",
    ru: "монтаж-светильника",
  },
  "elektrikas.jungiklis": {
    lt: "jungiklis",
    en: "light-switch",
    ru: "выключатель",
  },
  "elektrikas.saugikliai-skydelis": {
    lt: "saugikliai-skydelis",
    en: "fuse-box",
    ru: "щиток-автоматы",
  },
  "elektrikas.nuotekio-rele": {
    lt: "nuotekio-rele",
    en: "rcd-install",
    ru: "узо-реле-утечки",
  },
  "elektrikas.buitines-technikos-pajungimas": {
    lt: "buitines-technikos-pajungimas",
    en: "appliance-electrical-hookup",
    ru: "подключение-техники-электрик",
  },
  "baldininkas.ikea-komoda-stalas": {
    lt: "ikea-komoda-stalas",
    en: "ikea-assembly",
    ru: "сборка-ikea",
  },
  "baldininkas.lova-sofa": {
    lt: "lova-sofa",
    en: "bed-sofa-assembly",
    ru: "сборка-кровати-дивана",
  },
  "baldininkas.spinta-pax": {
    lt: "spinta-pax",
    en: "wardrobe-assembly",
    ru: "сборка-шкафа",
  },
  "baldininkas.virtuves-montavimas": {
    lt: "virtuves-montavimas",
    en: "kitchen-install",
    ru: "монтаж-кухни",
  },
  "baldininkas.isardymas-kraustymas": {
    lt: "isardymas-kraustymas",
    en: "furniture-dismantling",
    ru: "разборка-мебели",
  },
  "baldininkas.lentynu-kabinimas": {
    lt: "lentynu-kabinimas",
    en: "shelf-hanging",
    ru: "навеска-полок-мебельщик",
  },
  "baldininkas.baldu-remontas": {
    lt: "baldu-remontas",
    en: "furniture-repair",
    ru: "ремонт-мебели",
  },
  "dazytojas.sienu-perdazymas": {
    lt: "sienu-perdazymas",
    en: "wall-repainting",
    ru: "перекраска-стен",
  },
  "dazytojas.glaistymas-dazymas": {
    lt: "glaistymas-dazymas",
    en: "plastering-and-painting",
    ru: "шпаклевка-и-покраска",
  },
  "dazytojas.lubu-dazymas": {
    lt: "lubu-dazymas",
    en: "ceiling-painting",
    ru: "покраска-потолков",
  },
  "dazytojas.sienos-ir-lubos": {
    lt: "sienos-ir-lubos",
    en: "walls-and-ceiling-paint",
    ru: "покраска-стен-и-потолка",
  },
  "dazytojas.buto-dazymas": {
    lt: "buto-dazymas",
    en: "apartment-painting",
    ru: "покраска-квартиры",
  },
  "dazytojas.tapetu-klijavimas": {
    lt: "tapetu-klijavimas",
    en: "wallpaper-hanging",
    ru: "поклейка-обоев",
  },
  "dazytojas.tapetu-nuemimas-dazymas": {
    lt: "tapetu-nuemimas-dazymas",
    en: "wallpaper-removal-painting",
    ru: "снятие-обоев-и-покраска",
  },
  "meistras.duru-montavimas": {
    lt: "duru-montavimas",
    en: "door-installation",
    ru: "установка-дверей",
  },
  "meistras.duru-remontas": {
    lt: "duru-remontas",
    en: "door-repair",
    ru: "ремонт-дверей",
  },
  "meistras.langu-reguliavimas": {
    lt: "langu-reguliavimas",
    en: "window-adjustment",
    ru: "регулировка-окон",
  },
  "meistras.spynu-keitimas": {
    lt: "spynu-keitimas",
    en: "lock-replacement",
    ru: "замена-замков",
  },
  "meistras.tv-montavimas": {
    lt: "tv-montavimas",
    en: "tv-wall-mounting",
    ru: "монтаж-телевизора",
  },
  "meistras.lentynu-kabinimas": {
    lt: "lentynu-kabinimas",
    en: "shelves-rails-mirrors",
    ru: "навеска-полок-карнизов",
  },
  "meistras.buitines-technikos-pajungimas": {
    lt: "buitines-technikos-pajungimas",
    en: "appliance-hookup",
    ru: "подключение-техники-мастер",
  },
  "valymas.iprastas-valymas": {
    lt: "iprastas-valymas",
    en: "regular-cleaning",
    ru: "регулярная-уборка",
  },
  "valymas.generalinis-valymas": {
    lt: "generalinis-valymas",
    en: "deep-cleaning",
    ru: "генеральная-уборка",
  },
  "valymas.valymas-po-remonto": {
    lt: "valymas-po-remonto",
    en: "post-renovation-cleaning",
    ru: "уборка-после-ремонта",
  },
  "valymas.langu-valymas": {
    lt: "langu-valymas",
    en: "window-cleaning",
    ru: "мытье-окон",
  },
  "valymas.minkstu-baldu-valymas": {
    lt: "minkstu-baldu-valymas",
    en: "upholstery-cleaning",
    ru: "химчистка-мягкой-мебели",
  },
  "valymas.kilimu-valymas": {
    lt: "kilimu-valymas",
    en: "carpet-cleaning",
    ru: "чистка-ковров",
  },
  "valymas.valymas-po-nuomininku": {
    lt: "valymas-po-nuomininku",
    en: "move-out-cleaning",
    ru: "уборка-после-арендаторов",
  },
  "sodas.vejos-pjovimas": {
    lt: "vejos-pjovimas",
    en: "lawn-mowing",
    ru: "стрижка-газона",
  },
  "sodas.medziu-genejimas-pjovimas": {
    lt: "medziu-genejimas-pjovimas",
    en: "tree-pruning",
    ru: "обрезка-деревьев",
  },
  "sodas.apleisto-sklypo-tvarkymas": {
    lt: "apleisto-sklypo-tvarkymas",
    en: "overgrown-plot-cleanup",
    ru: "уборка-запущенного-участка",
  },
  "sodas.gyvatvoriu-karpymas": {
    lt: "gyvatvoriu-karpymas",
    en: "hedge-trimming",
    ru: "стрижка-живой-изгороди",
  },
  "sodas.sniego-valymas": {
    lt: "sniego-valymas",
    en: "snow-clearing",
    ru: "уборка-снега",
  },
  "sodas.vaismedziu-genejimas": {
    lt: "vaismedziu-genejimas",
    en: "fruit-tree-pruning",
    ru: "обрезка-плодовых-деревьев",
  },
  "sodas.kelmu-frezavimas": {
    lt: "kelmu-frezavimas",
    en: "stump-grinding",
    ru: "фрезерование-пней",
  },
  "santechnikas.maisytuvo-keitimas": {
    lt: "maisytuvo-keitimas",
    en: "tap-replacement",
    ru: "замена-смесителя",
  },
  "santechnikas.indaploves-pajungimas": {
    lt: "indaploves-pajungimas",
    en: "dishwasher-installation",
    ru: "подключение-посудомоечной-машины",
  },
  "santechnikas.radiatoriaus-keitimas": {
    lt: "radiatoriaus-keitimas",
    en: "radiator-replacement",
    ru: "замена-радиатора",
  },
  "santechnikas.vonios-silikonavimas": {
    lt: "vonios-silikonavimas",
    en: "bathroom-resealing",
    ru: "замена-силикона-в-ванной",
  },
  "elektrikas.kaitlentes-orkaites-pajungimas": {
    lt: "kaitlentes-orkaites-pajungimas",
    en: "hob-oven-installation",
    ru: "подключение-варочной-панели-духовки",
  },
  "meistras.langu-remontas": {
    lt: "langu-remontas",
    en: "window-repair",
    ru: "ремонт-окон",
  },
  "meistras.langu-tarpiniu-keitimas": {
    lt: "langu-tarpiniu-keitimas",
    en: "window-seal-replacement",
    ru: "замена-уплотнителей-окон",
  },
  "meistras.duru-atrakinimas": {
    lt: "duru-atrakinimas",
    en: "door-unlocking",
    ru: "вскрытие-двери",
  },
  "meistras.gartraukio-montavimas": {
    lt: "gartraukio-montavimas",
    en: "cooker-hood-installation",
    ru: "установка-вытяжки",
  },
  "meistras.zaliuziu-roletu-montavimas": {
    lt: "zaliuziu-roletu-montavimas",
    en: "blinds-installation",
    ru: "установка-жалюзи-рулонных-штор",
  },
};

export const problemSlugKeys = Object.keys(problemSlugs) as ProblemSlugKey[];

function safeDecode(slug: string) {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

export function problemSlug(
  categoryId: string,
  problemId: string,
  locale: Locale,
): string {
  const key = `${categoryId}.${problemId}` as ProblemSlugKey;
  return problemSlugs[key]?.[locale] ?? problemId;
}

export function problemFromSlug(
  categoryId: string,
  slug: string,
  locale: Locale,
): string | null {
  const decoded = safeDecode(slug);
  const prefix = `${categoryId}.`;
  for (const key of problemSlugKeys) {
    if (!key.startsWith(prefix)) continue;
    if (problemSlugs[key][locale] === decoded) {
      return key.slice(prefix.length);
    }
  }
  return null;
}

/** Resolve problem id + source locale from a URL slug (optionally scoped by category). */
export function localeForProblemSlug(
  slug: string,
  categoryId?: string | null,
): { categoryId: PublicCategoryId; problemId: string; locale: Locale } | null {
  const decoded = safeDecode(slug);
  for (const key of problemSlugKeys) {
    const [cat, problemId] = key.split(".") as [PublicCategoryId, string];
    if (categoryId && cat !== categoryId) continue;
    for (const [locale, value] of Object.entries(problemSlugs[key])) {
      if (value === decoded) {
        return { categoryId: cat, problemId, locale: locale as Locale };
      }
    }
  }
  return null;
}
