import en from "../../../messages/en.json";
import { publicProblems, WORK_HOUR_END, WORK_HOUR_START } from "@/config/catalog";
import { publicCategoryIds } from "@/config/category-slugs";
import { categoryHref, problemHref } from "@/lib/service-hrefs";
import {
  absoluteUrl,
  localePath,
  SITE_NAME,
  SITE_PHONE_DISPLAY,
} from "@/lib/seo";

// Built once per deploy: everything here comes from the catalog and messages.
export const dynamic = "force-static";

/**
 * Plain-text summary for AI assistants (llmstxt.org). English, because that
 * is what assistants read most reliably; links go to the Lithuanian pages,
 * which are the canonical ones, with English equivalents listed per trade.
 */
export function GET() {
  const names = en.serviceNames as Record<string, string>;
  const problemLabels = en.catalog.problems as Record<
    string,
    Record<string, string>
  >;
  const faq = en.home.faq as Record<string, string>;
  const url = (path: Parameters<typeof localePath>[1], locale: "lt" | "en") =>
    absoluteUrl(localePath(locale, path));

  const lines: string[] = [
    `# ${SITE_NAME}`,
    "",
    "> Atvažiuoja.lt is a service in Vilnius, Lithuania, for requesting a home or garden professional online: plumber, electrician, furniture assembler, painter, handyman, cleaning and garden work. The customer describes the job and a preferred time; Atvažiuoja.lt finds the professional and confirms by SMS and email who is coming and when.",
    "",
    "Key facts:",
    "",
    "- Area served: the city of Vilnius only.",
    `- Working hours: every day, ${WORK_HOUR_START}:00–${WORK_HOUR_END}:00 (Europe/Vilnius).`,
    "- Submitting and cancelling a request is free. The customer pays the professional directly for the work.",
    "- Prices below are indicative Vilnius labour ranges in euros, excluding materials and parts. The professional confirms the final price on site.",
    "- The site and the request form are available in Lithuanian, English and Russian.",
    `- Contact: ${SITE_PHONE_DISPLAY}, labas@atvaziuoja.lt.`,
    "",
    "## Main pages",
    "",
    `- [Request a professional](${url("/uzklausa", "en")}): the online request form (English).`,
    `- [How it works](${url("/kaip-veikia", "en")}): the three steps, what is free, and common questions.`,
    `- [All services and prices](${url("/paslaugos", "en")}): every trade with its common jobs.`,
    `- [Price list](${url("/kainos", "en")}): indicative labour prices and duration for every job in one table.`,
    `- [English-speaking handyman in Vilnius](${url("/uzsienieciams", "en")}): for people who do not speak Lithuanian.`,
    `- [For professionals](${url("/meistrams", "en")}): how tradespeople in Vilnius sign up to receive jobs.`,
    `- [For partner companies](${url("/partneriams", "en")}): rental managers, agencies and shops that pass small home jobs on for tenants or buyers.`,
    `- [Contacts](${url("/kontaktai", "en")})`,
    "",
    "## Services and indicative labour prices",
  ];

  for (const categoryId of publicCategoryIds) {
    lines.push(
      "",
      `### ${names[categoryId]}`,
      "",
      `Pages: [Lithuanian](${url(categoryHref(categoryId, "lt"), "lt")}), [English](${url(categoryHref(categoryId, "en"), "en")})`,
      "",
    );
    for (const problem of publicProblems(categoryId)) {
      const label = problemLabels[categoryId]?.[problem.id] ?? problem.label;
      const price =
        problem.priceFrom == null
          ? "priced individually"
          : problem.priceTo == null || problem.priceTo === problem.priceFrom
            ? `from €${problem.priceFrom}`
            : `€${problem.priceFrom}–${problem.priceTo}`;
      const unit = problem.durationUnit === "days" ? "days" : "h";
      const duration =
        problem.durationFrom == null
          ? ""
          : problem.durationTo == null ||
              problem.durationTo === problem.durationFrom
            ? `, about ${problem.durationFrom} ${unit}`
            : `, about ${problem.durationFrom}–${problem.durationTo} ${unit}`;
      lines.push(
        `- [${label}](${url(problemHref(categoryId, problem.id, "en"), "en")}): ${price}${duration}`,
      );
    }
  }

  lines.push("", "## Common questions", "");
  for (const n of [1, 2, 3, 4]) {
    lines.push(`**${faq[`q${n}`]}** ${faq[`a${n}`]}`, "");
  }

  return new Response(`${lines.join("\n").trimEnd()}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
