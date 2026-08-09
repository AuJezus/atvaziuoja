import type { JobFact } from "@/config/job-questions";

/** Identifies the job the interview was conducted for. */
export function buildJobKey(category: string, problems: string[]) {
  if (!category) return "";
  return `${category}:${[...problems].sort().join(",")}`;
}

/**
 * True when the new selection only adds jobs to the old one. Then the existing
 * answers still hold and the interview can continue instead of restarting.
 */
export function isJobKeyExtension(previous: string, next: string) {
  if (!previous || !next) return false;
  const [prevCategory, prevProblems = ""] = previous.split(":");
  const [nextCategory, nextProblems = ""] = next.split(":");
  if (prevCategory !== nextCategory) return false;
  const before = prevProblems ? prevProblems.split(",") : [];
  const after = new Set(nextProblems ? nextProblems.split(",") : []);
  return before.every((problem) => after.has(problem));
}

export type CollectedFact = {
  key: string;
  label: string;
  value: string;
};

function normalize(value: string) {
  return value
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Map a free-form model key/label back onto a checklist fact id. */
export function matchFactId(
  required: JobFact[],
  key: string,
  label?: string,
): string | null {
  const byId = required.find((fact) => fact.id === key);
  if (byId) return byId.id;

  const needle = normalize(key);
  const labelNeedle = label ? normalize(label) : "";

  for (const fact of required) {
    const idNorm = normalize(fact.id);
    const labelNorm = normalize(fact.label);
    if (
      needle === idNorm ||
      needle === labelNorm ||
      labelNeedle === idNorm ||
      labelNeedle === labelNorm ||
      labelNorm.includes(needle) ||
      needle.includes(labelNorm) ||
      (labelNeedle && labelNorm.includes(labelNeedle)) ||
      (labelNeedle && labelNeedle.includes(labelNorm))
    ) {
      return fact.id;
    }
  }

  return null;
}

/**
 * Rewrite model facts onto stable checklist ids and drop unknowns.
 * Optionally force-cover a fact the user just answered (chip click).
 */
export function normalizeCollectedFacts(
  required: JobFact[],
  incoming: CollectedFact[],
  answered?: { factId: string; value: string } | null,
): CollectedFact[] {
  const byId = new Map<string, CollectedFact>();
  const requiredById = new Map(required.map((fact) => [fact.id, fact]));

  for (const fact of incoming) {
    const id = matchFactId(required, fact.key, fact.label);
    if (!id) continue;
    const meta = requiredById.get(id);
    byId.set(id, {
      key: id,
      label: meta?.label ?? fact.label,
      value: fact.value,
    });
  }

  if (answered?.factId && requiredById.has(answered.factId)) {
    const meta = requiredById.get(answered.factId)!;
    byId.set(answered.factId, {
      key: answered.factId,
      label: meta.label,
      value: answered.value,
    });
  }

  return required
    .filter((fact) => byId.has(fact.id))
    .map((fact) => byId.get(fact.id)!);
}
