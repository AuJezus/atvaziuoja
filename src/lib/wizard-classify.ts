import {
  CATCH_ALL_PROBLEM_ID,
  getCategory,
  isCatchAllProblem,
  type CategoryId,
} from "@/config/catalog";

export type CatalogMatch = {
  category: CategoryId;
  problems: string[];
  /** False when the description fits no category: the customer explains it. */
  matched: boolean;
};

const UNKNOWN: CatalogMatch = {
  category: "nezinau",
  problems: ["nezinau"],
  matched: false,
};

/**
 * Holds the model's answer to the catalog: only real ids survive, a job never
 * sits next to the catch-all, and anything unusable becomes "not sure" so the
 * wizard still moves on with the customer's own words.
 */
export function pickCatalogJobs(answer: {
  category?: unknown;
  problems?: unknown;
}): CatalogMatch {
  const category =
    typeof answer.category === "string"
      ? getCategory(answer.category.trim())
      : undefined;
  if (!category || category.id === "nezinau") return UNKNOWN;

  const known = new Set(category.problems.map((problem) => problem.id));
  const wanted = (Array.isArray(answer.problems) ? answer.problems : [])
    .filter((id): id is string => typeof id === "string")
    .map((id) => id.trim())
    .filter((id) => known.has(id));
  const jobs = [...new Set(wanted.filter((id) => !isCatchAllProblem(id)))];

  return {
    category: category.id,
    problems: jobs.length ? jobs.slice(0, 4) : [CATCH_ALL_PROBLEM_ID],
    matched: true,
  };
}
