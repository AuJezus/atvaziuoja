/**
 * The parts of the request interview that run without the model: recognising
 * a tapped answer and writing a plain brief when the model cannot be reached.
 */

function plain(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** True when the answer is one of the authored chips, word for word. */
export function tappedSuggestion(answer: string, suggestions: string[]) {
  const given = plain(answer);
  return Boolean(given) && suggestions.some((item) => plain(item) === given);
}

/**
 * "TV montavimas. Sienos tipas: Betonas. Įstrižainė: 55 coliai." Dry, but a
 * fixer gets every answer even when no model wrote the brief.
 */
export function scriptedSummary(
  jobs: string[],
  facts: { label: string; value: string }[],
) {
  const sentence = (text: string) => {
    const trimmed = text.trim().replace(/[.:;,\s]+$/, "");
    return trimmed ? `${trimmed}.` : "";
  };
  return [
    sentence(jobs.filter(Boolean).join(", ")),
    ...facts.map((fact) =>
      sentence(`${fact.label.trim().replace(/[?:]+$/, "")}: ${fact.value}`),
    ),
  ]
    .filter(Boolean)
    .join(" ");
}
