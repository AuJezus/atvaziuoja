"use client";

import { useTranslations } from "next-intl";
import { factMessageKeys } from "@/config/job-questions";

/**
 * Client-side counterpart of `getJobFactTranslator().storedLabel`, for the
 * collected-answers list in the interview. Facts restored from a draft carry
 * the Lithuanian checklist label, so they are translated on render.
 *
 * Only mounted under the wizard route, which is where the `jobFacts` namespace
 * is added back to the client message set.
 */
export function useJobFactLabel() {
  const t = useTranslations("jobFacts");
  const tProblems = useTranslations("catalog.problems");

  return (
    category: string,
    factKey: string,
    fallback: string,
    options?: { withProblem?: boolean },
  ) => {
    const messageKey = factMessageKeys(category, factKey).find((key) =>
      t.has(`${key}.label`),
    );
    // The Lithuanian fallback already carries its own job prefix.
    if (!messageKey) return fallback;

    const label = t(`${messageKey}.label`);
    if (!options?.withProblem) return label;

    const [, , problemId] = messageKey.split(".");
    const problemKey = `${category}.${problemId}`;
    return tProblems.has(problemKey)
      ? `${tProblems(problemKey)}: ${label}`
      : label;
  };
}
