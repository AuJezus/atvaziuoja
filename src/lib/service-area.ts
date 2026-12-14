/**
 * Where a fixer can actually be sent today. Addresses elsewhere are not turned
 * into requests; the customer is offered the city waitlist instead.
 */
type AddressPlace = {
  city?: string | null;
  municipality?: string | null;
};

/** Cities shown by name in the waitlist counts; anything else is "other". */
export const waitlistCities = ["Kaunas", "Klaipėda"] as const;

/**
 * Vilnius city and Vilnius district count as served. An address with no place
 * data at all is let through, so a lookup hiccup never blocks a real customer.
 */
export function isServedAddress(place: AddressPlace | null | undefined) {
  const municipality = place?.municipality?.trim().toLowerCase();
  if (municipality) return municipality.startsWith("vilniaus");
  const city = place?.city?.trim().toLowerCase();
  if (city) return city === "vilnius";
  return true;
}

/** City name to file a waitlist entry under, e.g. "Kaunas". */
export function waitlistCityOf(place: AddressPlace | null | undefined) {
  const name =
    place?.city?.trim() ||
    place?.municipality?.trim().replace(/\s+(m|r)\.\s*sav\.?$/i, "") ||
    "";
  return name.slice(0, 80);
}

const WAITLIST_PREFIX = "waitlist:";

/** Waitlist leads keep their city in `leads.source`, e.g. "waitlist:Kaunas". */
export function waitlistSource(city: string) {
  return `${WAITLIST_PREFIX}${city.trim() || "?"}`;
}

export function cityFromWaitlistSource(source: string) {
  return source.startsWith(WAITLIST_PREFIX)
    ? source.slice(WAITLIST_PREFIX.length)
    : null;
}
