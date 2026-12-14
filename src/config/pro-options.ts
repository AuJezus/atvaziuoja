import { categories, type CategoryId } from "@/config/catalog";

/** Trades a pro can sign up for: every real category, minus the "not sure" one. */
export const proTradeIds = categories
  .map((category) => category.id)
  .filter((id): id is Exclude<CategoryId, "nezinau"> => id !== "nezinau");

/**
 * Vilnius elderships (seniūnijos) plus two shortcuts. Place names stay in
 * Lithuanian in every locale; only `all` and `rajonas` are translated.
 */
export const proAreas = [
  { id: "all", label: "Visas Vilnius" },
  { id: "antakalnis", label: "Antakalnis" },
  { id: "fabijoniskes", label: "Fabijoniškės" },
  { id: "grigiskes", label: "Grigiškės" },
  { id: "justiniskes", label: "Justiniškės" },
  { id: "karoliniskes", label: "Karoliniškės" },
  { id: "lazdynai", label: "Lazdynai" },
  { id: "naujamiestis", label: "Naujamiestis" },
  { id: "naujininkai", label: "Naujininkai" },
  { id: "naujoji-vilnia", label: "Naujoji Vilnia" },
  { id: "paneriai", label: "Paneriai" },
  { id: "pasilaiciai", label: "Pašilaičiai" },
  { id: "pilaite", label: "Pilaitė" },
  { id: "rasos", label: "Rasos" },
  { id: "senamiestis", label: "Senamiestis" },
  { id: "seskine", label: "Šeškinė" },
  { id: "snipiskes", label: "Šnipiškės" },
  { id: "verkiai", label: "Verkiai" },
  { id: "vilkpede", label: "Vilkpėdė" },
  { id: "virsuliskes", label: "Viršuliškės" },
  { id: "zirmunai", label: "Žirmūnai" },
  { id: "zverynas", label: "Žvėrynas" },
  { id: "rajonas", label: "Vilniaus rajonas" },
] as const;

/**
 * Cities we do not send jobs in yet. A fixer who picks one is kept on the
 * waitlist for it. Kept out of `proAreas` so request matching and the triage
 * prompt stay Vilnius-only. Labels are translated under "pros.waitlistAreas".
 */
export const proWaitlistAreas = [
  { id: "kaunas", label: "Kaunas" },
  { id: "klaipeda", label: "Klaipėda" },
  { id: "kitur", label: "Kitas miestas" },
] as const;

export const proWaitlistAreaIds: readonly string[] = proWaitlistAreas.map(
  (area) => area.id,
);

/** True when none of the fixer's areas is in Vilnius. */
export function isWaitlistOnly(areas: readonly string[]) {
  return (
    areas.length > 0 && areas.every((id) => proWaitlistAreaIds.includes(id))
  );
}

export type ProAreaId = (typeof proAreas)[number]["id"];
export const proAreaIds = proAreas.map((area) => area.id);
/** Area ids whose label comes from the messages instead of the place name. */
export const translatedAreaIds: readonly string[] = ["all", "rajonas"];

/** Rough weekly availability. Labels here are the Lithuanian admin ones. */
export const proAvailability = [
  { id: "weekday-morning", label: "Darbo d. rytais (7–12)" },
  { id: "weekday-afternoon", label: "Darbo d. dieną (12–18)" },
  { id: "weekday-evening", label: "Darbo d. vakarais (po 18)" },
  { id: "weekend", label: "Savaitgaliais" },
  { id: "urgent", label: "Skubūs iškvietimai tą pačią dieną" },
] as const;

export type ProAvailabilityId = (typeof proAvailability)[number]["id"];
export const proAvailabilityIds = proAvailability.map((slot) => slot.id);

export function proAreaLabel(id: string) {
  return (
    proAreas.find((area) => area.id === id)?.label ??
    proWaitlistAreas.find((area) => area.id === id)?.label ??
    id
  );
}

export function proAvailabilityLabel(id: string) {
  return proAvailability.find((slot) => slot.id === id)?.label ?? id;
}

export function proTradeLabel(id: string) {
  return categories.find((category) => category.id === id)?.label ?? id;
}
