import type { AddressSuggestion } from "@/app/api/address/suggest/route";

/**
 * Settles an address the customer typed but did not tap in the suggestion
 * list, so "Toliau" does not bounce them back for something we can work out.
 */

/** "Girulių g. 7-81, Vilnius" -> "giruliu 7-81": the part people actually type. */
export function addressKey(text: string) {
  return text
    .split(",")[0]
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(g|gatve|pr|prospektas|al|aleja|pl|plentas|kel|kelias|skg|a)\b\.?/g, " ")
    .replace(/[–—]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/[^a-z0-9а-яё-]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** A street name with a house number: enough for a fixer to find the door. */
export function looksLikeAddress(text: string) {
  const key = addressKey(text);
  return key.length >= 5 && /[a-zа-яё]{3,}/.test(key) && /\d/.test(key);
}

/**
 * The suggestion the typed text clearly means, or null when the customer has
 * to choose. A flat number the registry does not know ("... 7-81" when only
 * "... 7" is listed) keeps the typed flat on the listed building.
 */
export function matchTypedAddress(
  typed: string,
  suggestions: AddressSuggestion[],
): AddressSuggestion | null {
  const key = addressKey(typed);
  if (!key || suggestions.length === 0) return null;

  const exact = suggestions.filter((s) => addressKey(s.addressText) === key);
  if (exact.length >= 1) {
    // Same street and number in two towns: only Vilnius-or-nothing is a guess.
    return exact.length === 1 ? exact[0] : null;
  }

  const flat = key.match(/^(.*\d[a-z]?)-(\d+[a-z]?)$/);
  if (flat) {
    const buildings = suggestions.filter(
      (s) => addressKey(s.addressText) === flat[1],
    );
    if (buildings.length === 1) {
      const building = buildings[0];
      const [head, ...rest] = building.addressText.split(",");
      const addressText = [`${head.trim()}-${flat[2]}`, ...rest.map((p) => p.trim())]
        .filter(Boolean)
        .join(", ");
      return { ...building, addressText, flat: flat[2] };
    }
  }

  return null;
}
