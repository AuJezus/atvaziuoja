import { getTranslations } from "next-intl/server";
import { factMessageKeys, type JobFact } from "@/config/job-questions";

type LabelOptions = {
  withProblem?: boolean;
};

export type JobFactTranslator = {
  label: (
    fact: Pick<JobFact, "messageKey" | "label">,
    options?: LabelOptions,
  ) => string;
  suggestions: (
    fact: Pick<JobFact, "messageKey" | "suggestions">,
  ) => string[] | undefined;
  storedLabel: (
    category: string,
    factKey: string,
    fallback: string,
    options?: LabelOptions,
  ) => string;
  /** Catalog job name in the customer's language. */
  problemLabel: (category: string, problemId: string, fallback: string) => string;
};

export async function getJobFactTranslator(
  locale: string,
): Promise<JobFactTranslator> {
  const t = await getTranslations({ locale, namespace: "jobFacts" });
  const tProblems = await getTranslations({
    locale,
    namespace: "catalog.problems",
  });

  /**
   * The Lithuanian fallback already carries its own job prefix, so the prefix
   * is only added when the label itself came from the catalog.
   */
  function compose(
    messageKey: string | undefined,
    fallback: string,
    options?: LabelOptions,
  ) {
    if (!messageKey || !t.has(`${messageKey}.label`)) return fallback;
    const label = t(`${messageKey}.label`);
    if (!options?.withProblem) return label;

    const [, category, problemId] = messageKey.split(".");
    const problemKey = `${category}.${problemId}`;
    return tProblems.has(problemKey)
      ? `${tProblems(problemKey)}: ${label}`
      : label;
  }

  return {
    label: (fact, options) => compose(fact.messageKey, fact.label, options),

    suggestions: (fact) =>
      fact.messageKey && t.has(`${fact.messageKey}.suggestions`)
        ? (t.raw(`${fact.messageKey}.suggestions`) as string[])
        : fact.suggestions,

    problemLabel: (category, problemId, fallback) =>
      tProblems.has(`${category}.${problemId}`)
        ? tProblems(`${category}.${problemId}`)
        : fallback,

    storedLabel: (category, factKey, fallback, options) => {
      for (const messageKey of factMessageKeys(category, factKey)) {
        if (t.has(`${messageKey}.label`)) {
          return compose(messageKey, fallback, options);
        }
      }
      return fallback;
    },
  };
}
