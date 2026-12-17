import { isServedAddress } from "@/lib/service-area";

/**
 * Helpers for the address lookup proxy. The registry behind it covers all of
 * Lithuania, while fixers are only sent out in and around Vilnius.
 */

/**
 * Stems of Lithuanian towns big enough that someone would type them after a
 * street. Matched on the text without diacritics, so "Šiauliai", "siauliuose"
 * and "Siauliu" all hit "siaul".
 */
const OTHER_PLACE_STEMS = [
  "kaun",
  "klaiped",
  "siaul",
  "panevez",
  "alyt",
  "marijampol",
  "mazeik",
  "jonav",
  "uten",
  "kedain",
  "tels",
  "taurag",
  "ukmerg",
  "visagin",
  "plung",
  "kreting",
  "palang",
  "radvilisk",
  "druskinink",
  "silut",
  "gargzd",
  "rokisk",
  "birz",
  "elektren",
  "kursen",
  "garliav",
  "jurbark",
  "vilkavisk",
  "raseini",
  "anyksc",
  "prien",
  "joniski",
  "kaisiador",
  "varen",
  "nering",
  "trak",
  "lentvar",
  "sirvint",
  "moleta",
  "salcinink",
  "svencion",
];

function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * True when the typed text already says which town it is in, so adding
 * "Vilnius" to the search would only confuse it. Only words after the first
 * one count: "Kauno g. 16" and "Trakų g. 5" are Vilnius streets, while
 * "Savanorių 100 Kaunas" is an address in Kaunas.
 */
export function namesAnotherPlace(text: string) {
  const words = plain(text)
    .split(/[^a-z]+/)
    .filter(Boolean);
  if (words.some((word) => word.startsWith("viln"))) return true;
  // A street named after a town ("Kauno g.") is followed by its street word.
  const streetWords = new Set([
    "g",
    "gatve",
    "pr",
    "prospektas",
    "al",
    "aleja",
    "pl",
    "plentas",
    "kel",
    "kelias",
    "skg",
    "a",
  ]);
  return words.some((word, index) => {
    if (index === 0) return false;
    if (streetWords.has(words[index + 1] ?? "")) return false;
    return OTHER_PLACE_STEMS.some(
      (stem) => word.startsWith(stem) && word.length >= stem.length + 1,
    );
  });
}

/** Addresses we can serve first, the rest after, each group in its own order. */
export function rankServedFirst<
  T extends { city?: string | null; municipality?: string | null },
>(suggestions: T[]): T[] {
  // No place data at all counts as "unknown", not as served.
  const served = (item: T) =>
    Boolean(item.municipality || item.city) && isServedAddress(item);
  return [
    ...suggestions.filter(served),
    ...suggestions.filter((item) => !served(item)),
  ];
}
