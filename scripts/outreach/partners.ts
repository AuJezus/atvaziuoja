import { config } from "./config";
import { humanize } from "./prompts";
import type { Contact } from "./types";

/**
 * The second audience: Vilnius companies whose tenants, guests or buyers
 * keep needing small jobs done. They do not join as fixers; they send us
 * customers. Only registered companies are written to (ERĮ art. 81 lets a
 * legal person get an offer as long as every mail carries an opt-out).
 */
export const SEGMENTS: Record<string, { people: string; line: string }> = {
  "Short-term rental manager": {
    people: "jūsų nuomojamiems butams",
    line: "Jei jūsų prižiūrimuose butuose reikia greitai ką nors sutaisyti ar sumontuoti, užklausą galite palikti internetu.",
  },
  "Rental administrator": {
    people: "jūsų nuomojamiems butams",
    line: "Jei jūsų administruojamuose butuose reikia ką nors sutaisyti ar sumontuoti, užklausą galite palikti internetu arba duoti nuorodą nuomininkams.",
  },
  "Real estate agency": {
    people: "jūsų klientams",
    line: "Jei jūsų klientams įsikeliant į naujus namus reikia smulkių darbų, galite duoti jiems šią nuorodą.",
  },
  "Interior designer": {
    people: "jūsų projektams",
    line: "Jei jūsų projektuose reikia rankų smulkiems montavimo darbams, užklausą galite palikti internetu.",
  },
  "Furniture or kitchen shop": {
    people: "jūsų pirkėjams",
    line: "Jei pirkėjai klausia, kas surinks ar sumontuos tai, ką nusipirko, galite duoti jiems šią nuorodą.",
  },
  "Electronics or appliance shop": {
    people: "jūsų pirkėjams",
    line: "Jei pirkėjai klausia, kas pakabins televizorių ar pajungs techniką, galite duoti jiems šią nuorodą.",
  },
};

export const isPartner = (c: Pick<Contact, "audience">) => c.audience === "partner";

/** Filled in by code from fixed sentences: nothing here is written by a model. */
export function partnerInvite(c: Contact) {
  const m = config.partnerTemplate.match(/^Tema:\s*(.+)\n+([\s\S]+)$/);
  if (!m) throw new Error("partner-template.md must start with a 'Tema: ...' line");
  const s = SEGMENTS[c.trade] ?? SEGMENTS["Real estate agency"];
  const fill = (t: string) => t.replace(/\{\{people\}\}/g, s.people).replace(/\{\{line\}\}/g, s.line);
  return { subject: humanize(fill(m[1].trim())), body: humanize(fill(m[2].trim())) };
}

export function partnerPrompt(opts: { limit: number; knownSites: string[]; segments?: string[] }) {
  const segments = opts.segments?.length ? opts.segments : Object.keys(SEGMENTS);
  return `Find up to ${opts.limit} companies in Vilnius, Lithuania, of these kinds, a few of each rather than all of one: ${segments.join(", ")}.

What the kinds mean:
- Short-term rental manager: runs Airbnb / Booking.com flats for owners.
- Rental administrator: manages long-term rental flats for owners.
- Real estate agency: sells or rents homes in Vilnius.
- Interior designer: a design studio registered as a company.
- Furniture or kitchen shop: sells furniture or kitchens, especially without assembly included.
- Electronics or appliance shop: sells TVs or household appliances, especially without installation included.

Rules:
- Small and mid-sized local companies. Not national chains, not banks, not marketplaces.
- It must be a registered company: the legal name with its form (UAB, MB, IĮ or AB) must be printed on the site. No private persons, no sole traders without a company.
- The email must be printed on their OWN website. Never guess or build an email from a domain name.
- "site" must be the exact URL of ONE page where both the email and the legal name with its form (for example "UAB Namų raktas") are printed. Usually the contacts or company-details page.

We already have these sites, skip them:
${opts.knownSites.join(", ") || "-"}

For each company return:
- "name": the legal name with its form, as printed, e.g. "Namų raktas, UAB"
- "email": exactly as printed
- "trade": one of: ${Object.keys(SEGMENTS).join(" | ")}
- "districts": "Vilnius"
- "site": the page URL described above
- "notes": one plain English sentence, 25 words at most, on what they do

Fewer good ones is better than many doubtful ones. If you find none, return an empty list.

Answer format: {"fixers": [{"name": "...", "email": "...", "trade": "...", "districts": "...", "site": "...", "notes": "..."}]}`;
}
