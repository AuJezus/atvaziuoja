import { nanoid } from "nanoid";
import { db } from "@/db";
import {
  fixerLeads,
  jobCloseouts,
  leadOffers,
  opsMarks,
  proBlocks,
  proClients,
  proDocuments,
  proJobs,
  proLoginTokens,
  proOffers,
  pros,
  proSessions,
  requests,
  reviews,
  visitChanges,
  smsLog,
  smsMessages,
  type NewPro,
  type NewRequest,
} from "@/db/schema";

/** Empties every table a flow test writes to, children first. */
export async function clearDb() {
  for (const table of [
    visitChanges,
    reviews,
    jobCloseouts,
    proDocuments,
    proJobs,
    proClients,
    proBlocks,
    proOffers,
    leadOffers,
    proSessions,
    proLoginTokens,
    requests,
    fixerLeads,
    pros,
    smsMessages,
    smsLog,
    opsMarks,
  ]) {
    await db.delete(table);
  }
}

let serial = 0;

/** A customer request as the wizard saves it: a leaking tap in Vilnius. */
export async function makeRequest(now: number, over: Partial<NewRequest> = {}) {
  serial += 1;
  const [row] = await db
    .insert(requests)
    .values({
      id: nanoid(),
      publicCode: `ATV-TEST${String(serial).padStart(4, "0")}`,
      category: "santechnikas",
      problems: ["teka-ciaupas"],
      urgency: "planuojama",
      address: "Testo g. 1",
      city: "Vilnius",
      preferredDate: "2026-12-18",
      preferredTimeWindow: "priespietis",
      timeFrom: "10:00",
      timeTo: "13:00",
      name: "Klientas",
      phone: `+3706111${String(serial).padStart(4, "0")}`,
      email: `klientas${serial}@example.com`,
      status: "new",
      locale: "lt",
      createdAt: new Date(now),
      updatedAt: new Date(now),
      ...over,
    })
    .returning();
  return row;
}

/** A signed-up fixer. Without `email` they are reached by SMS. */
export async function makePro(over: Partial<NewPro> = {}) {
  serial += 1;
  const [row] = await db
    .insert(pros)
    .values({
      id: nanoid(),
      name: `Meistras ${serial}`,
      phone: `+3706222${String(serial).padStart(4, "0")}`,
      email: `meistras${serial}@example.com`,
      trades: ["santechnikas"],
      areas: ["all"],
      availability: [],
      offersConsentAt: new Date(),
      status: "active",
      ...over,
    })
    .returning();
  return row;
}

/** Fixer leads (not signed up) of one trade. */
export async function makeLeads(count: number, trade = "santechnikas") {
  const rows = [];
  for (let i = 0; i < count; i += 1) {
    serial += 1;
    rows.push({
      id: nanoid(),
      name: `Kandidatas ${serial}`,
      phone: `+3706333${String(serial).padStart(4, "0")}`,
      trades: [trade],
    });
  }
  return db.insert(fixerLeads).values(rows).returning();
}
