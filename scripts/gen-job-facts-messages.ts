/**
 * Regenerates the Lithuanian `jobFacts` namespace from src/config/job-questions.ts.
 *
 * job-questions.ts stays the Lithuanian source of truth (it feeds the Gemini
 * prompt); this mirrors it into messages/lt.json so the chips and stored fact
 * labels — which are rendered verbatim — can be translated per locale.
 *
 *   pnpm exec tsx scripts/gen-job-facts-messages.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { allJobFactEntries } from "../src/config/job-questions";

type Entry = { label: string; suggestions?: string[] };

function setPath(root: Record<string, unknown>, path: string, value: Entry) {
  const parts = path.split(".");
  let node = root;
  for (const part of parts.slice(0, -1)) {
    node[part] ??= {};
    node = node[part] as Record<string, unknown>;
  }
  node[parts.at(-1)!] = value;
}

const namespace: Record<string, unknown> = {};
for (const { messageKey, fact } of allJobFactEntries()) {
  setPath(namespace, messageKey, {
    label: fact.label,
    ...(fact.suggestions?.length ? { suggestions: fact.suggestions } : {}),
  });
}

const path = new URL("../messages/lt.json", import.meta.url).pathname;
const messages = JSON.parse(readFileSync(path, "utf8")) as Record<
  string,
  unknown
>;
messages.jobFacts = namespace;
writeFileSync(path, `${JSON.stringify(messages, null, 2)}\n`);

const count = allJobFactEntries().length;
const strings = allJobFactEntries().reduce(
  (total, { fact }) => total + 1 + (fact.suggestions?.length ?? 0),
  0,
);
console.log(`wrote ${count} facts (${strings} strings) into messages/lt.json`);
