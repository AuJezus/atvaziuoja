/**
 * Mirrors the Lithuanian `jobFacts` namespace into en.json and ru.json using
 * scripts/job-facts-translations.json, which maps each distinct Lithuanian
 * string once so a phrase reused across jobs is always worded the same way.
 *
 * Exits non-zero and lists what is missing rather than silently shipping
 * Lithuanian into another locale.
 *
 *   pnpm exec tsx scripts/translate-job-facts-messages.ts
 */
import { readFileSync, writeFileSync } from "node:fs";

type Node = { label: string; suggestions?: string[] };
type Tree = { [key: string]: Tree | Node };
type Dictionary = Record<string, { en: string; ru: string }>;

const dir = new URL("..", import.meta.url).pathname;
const read = (file: string) =>
  JSON.parse(readFileSync(`${dir}${file}`, "utf8")) as Record<string, unknown>;

const dictionary = read("scripts/job-facts-translations.json") as Dictionary;
const lt = read("messages/lt.json");
const source = lt.jobFacts as Tree;

const missing = new Set<string>();

function translate(value: string, locale: "en" | "ru") {
  const entry = dictionary[value];
  if (!entry?.[locale]) {
    missing.add(value);
    return value;
  }
  return entry[locale];
}

function isFact(node: Tree | Node): node is Node {
  return typeof (node as Node).label === "string";
}

function walk(node: Tree, locale: "en" | "ru"): Tree {
  const out: Tree = {};
  for (const [key, child] of Object.entries(node)) {
    out[key] = isFact(child)
      ? {
          label: translate(child.label, locale),
          ...(child.suggestions
            ? {
                suggestions: child.suggestions.map((s) => translate(s, locale)),
              }
            : {}),
        }
      : walk(child as Tree, locale);
  }
  return out;
}

for (const locale of ["en", "ru"] as const) {
  const messages = read(`messages/${locale}.json`);
  messages.jobFacts = walk(source, locale);
  writeFileSync(
    `${dir}messages/${locale}.json`,
    `${JSON.stringify(messages, null, 2)}\n`,
  );
}

if (missing.size) {
  console.error(`missing ${missing.size} translation(s):`);
  for (const value of missing) console.error(`  ${value}`);
  process.exit(1);
}

console.log("jobFacts mirrored into en.json and ru.json");
