import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  calls,
  fixerLeads,
  proOffers,
  pros,
  requests,
  type Request,
} from "@/db/schema";
import { getCategory, getProblemLabels } from "@/config/catalog";
import type { CallResult, CallTestRole } from "@/lib/ai-calls";
import { statusUrl } from "@/lib/app-url";
import { normalizePhone } from "@/lib/notifications-phone";
import { createLoginLink } from "@/lib/pro/auth";
import { offerUrl } from "@/lib/pro/offers";

/**
 * What the phone assistant may know and do for a caller. Everything here is
 * keyed by the number the call came from, never by anything the caller says:
 * a caller only ever hears about their own orders or jobs, no address or
 * phone number is given out, and a link is only ever texted to the number
 * already on the order, so a faked caller number gains nothing.
 */

const DAY = 24 * 60 * 60_000;
/** Orders older than this are history, not something to ask about by phone. */
const RECENT_MS = 60 * DAY;

const STATUS: Record<string, string> = {
  new: "gauta, ieškome meistro",
  reviewing: "ieškome meistro",
  confirmed: "meistras rastas, vizitas patvirtintas",
  done: "darbas atliktas",
  cancelled: "atšaukta",
};

function what(request: Request) {
  const category = getCategory(request.category)?.label ?? request.category;
  const problems = getProblemLabels(request.category, request.problems ?? []);
  return problems.length ? `${category}: ${problems.join(", ")}` : category;
}

function wished(request: Request) {
  return (
    [request.preferredDate, request.preferredTimeWindow]
      .filter(Boolean)
      .join(" ") || null
  );
}

async function recentRequests(now: number) {
  return db
    .select()
    .from(requests)
    .where(gte(requests.createdAt, new Date(now - RECENT_MS)))
    .orderBy(desc(requests.createdAt));
}

export type CallerContext =
  | { role: "unknown" }
  | { role: "lead"; name: string }
  | {
      role: "customer";
      orders: {
        code: string;
        what: string;
        status: string;
        wishedTime: string | null;
        visitTime: string | null;
        fixerFirstName: string | null;
      }[];
    }
  | {
      role: "fixer";
      name: string;
      jobs: { code: string; what: string; visitTime: string | null }[];
    };

/** Who is calling and what of theirs the assistant may talk about. */
export async function callerContext(
  caller: string | null,
  now = Date.now(),
): Promise<CallerContext> {
  const phone = caller ? normalizePhone(caller) : "";
  if (!phone) return { role: "unknown" };

  const [pro] = await db
    .select()
    .from(pros)
    .where(eq(pros.phone, phone))
    .limit(1);
  if (pro && pro.status !== "rejected") {
    const jobs = await db
      .select()
      .from(requests)
      .where(and(eq(requests.proId, pro.id), eq(requests.status, "confirmed")))
      .orderBy(desc(requests.createdAt))
      .limit(5);
    return {
      role: "fixer",
      name: pro.name,
      jobs: jobs.map((job) => ({
        code: job.publicCode,
        what: what(job),
        visitTime: job.arrivalWindow ?? wished(job),
      })),
    };
  }

  const own = (await recentRequests(now))
    .filter((request) => normalizePhone(request.phone) === phone)
    .slice(0, 3);
  if (own.length) {
    return {
      role: "customer",
      orders: own.map((request) => ({
        code: request.publicCode,
        what: what(request),
        status: STATUS[request.status] ?? request.status,
        wishedTime: wished(request),
        visitTime: request.arrivalWindow ?? null,
        fixerFirstName: request.meistrasName?.split(" ")[0] ?? null,
      })),
    };
  }

  const lead = (await db.select().from(fixerLeads)).find(
    (row) => normalizePhone(row.phone) === phone,
  );
  if (lead) return { role: "lead", name: lead.name };
  return { role: "unknown" };
}

/**
 * The link a caller can act through, with the number it must be texted to:
 * a customer's order page (status, asking for another time) or a fixer's
 * signed-in account. Null when this number has nothing of its own. `code`
 * picks one of the caller's own orders; anything else falls back to the
 * latest one that is still open.
 */
export async function callerLink(
  caller: string | null,
  code: string | null,
  now = Date.now(),
) {
  const phone = caller ? normalizePhone(caller) : "";
  if (!phone) return null;

  const [pro] = await db
    .select()
    .from(pros)
    .where(and(eq(pros.phone, phone), inArray(pros.status, ["new", "active"])))
    .limit(1);
  if (pro) {
    // A booked job has its own link, where the fixer can also ask the
    // customer for another time; it is the same link we texted them before.
    const wantedJob = code?.trim().toUpperCase();
    const booked = await db
      .select({ code: requests.publicCode, token: proOffers.token })
      .from(requests)
      .innerJoin(
        proOffers,
        and(
          eq(proOffers.requestId, requests.id),
          eq(proOffers.proId, requests.proId),
        ),
      )
      .where(and(eq(requests.proId, pro.id), eq(requests.status, "confirmed")))
      .orderBy(desc(requests.createdAt));
    const job =
      booked.find((row) => row.code.toUpperCase() === wantedJob) ??
      (booked.length === 1 ? booked[0] : undefined);
    if (job) {
      return {
        to: pro.phone,
        text: `Atvaziuoja.lt: darbas ${job.code}. Laiko keitimas ir detales: ${offerUrl(job.token).replace(/^https?:\/\//, "")}`,
      };
    }
    return {
      to: pro.phone,
      text: `Atvaziuoja.lt: nuoroda i jusu darbus ir uzsakymus (galioja 24 val.): ${(await createLoginLink(pro.id, DAY)).replace(/^https?:\/\//, "")}`,
    };
  }

  const own = (await recentRequests(now)).filter(
    (request) => normalizePhone(request.phone) === phone,
  );
  const wanted = code?.trim().toUpperCase();
  const request =
    own.find((row) => row.publicCode.toUpperCase() === wanted) ??
    own.find((row) => !["done", "cancelled"].includes(row.status)) ??
    own[0];
  if (!request) return null;
  const link = statusUrl(request.publicCode, request.locale).replace(
    /^https?:\/\//,
    "",
  );
  return {
    to: request.phone,
    text:
      request.locale === "en"
        ? `Atvaziuoja.lt: your order ${request.publicCode}. Status and asking for another time: ${link}`
        : request.locale === "ru"
          ? `Atvaziuoja.lt: ваш заказ ${request.publicCode}. Статус и просьба о другом времени: ${link}`
          : `Atvaziuoja.lt: jusu uzsakymas ${request.publicCode}. Busena ir kito laiko prasymas cia: ${link}`,
  };
}

/**
 * What a practice call is told about its pretended caller: made-up orders
 * and jobs, so our own test calls never read or touch real ones.
 */
export function testCallerContext(role: CallTestRole): CallerContext {
  const visitTime = "pirmadienis, sausio 11 d., apie 10:00";
  if (role === "customer") {
    return {
      role: "customer",
      orders: [
        {
          code: "ATV-TESTAS01",
          what: "Santechnikas: teka čiaupas",
          status: STATUS.confirmed,
          wishedTime: "2027-01-11 rytas",
          visitTime,
          fixerFirstName: "Tomas",
        },
      ],
    };
  }
  if (role === "fixer") {
    return {
      role: "fixer",
      name: "Tomas Testas",
      jobs: [
        { code: "ATV-TESTAS01", what: "Santechnikas: teka čiaupas", visitTime },
        {
          code: "ATV-TESTAS02",
          what: "Santechnikas: užsikimšo kriauklė",
          visitTime: "trečiadienis, sausio 13 d., apie 15:30",
        },
      ],
    };
  }
  if (role === "lead") return { role: "lead", name: "Petras Testas" };
  return { role: "unknown" };
}

/** Keeps a finished call. Never throws: the ops note must still go out. */
export async function saveCall(result: CallResult) {
  try {
    await db.insert(calls).values({
      caller: result.caller,
      seconds: result.seconds,
      job: result.job,
      actions: result.actions,
      transcript: result.transcript,
      problem: result.test
        ? `BANDOMASIS (${result.test})${result.problem ? `: ${result.problem}` : ""}`
        : result.problem,
    });
  } catch (error) {
    console.error("[call not saved]", error);
  }
}

/** Saved calls, newest first; with a phone, only that caller's. */
export async function recentCalls(phone: string | null, limit: number) {
  const rows = await db
    .select()
    .from(calls)
    .where(phone ? eq(calls.caller, phone) : undefined)
    .orderBy(desc(calls.createdAt), desc(calls.id))
    .limit(limit);
  return rows.map((row) => ({
    at: row.createdAt.toISOString(),
    caller: row.caller,
    seconds: row.seconds,
    job: row.job,
    actions: row.actions,
    problem: row.problem,
    transcript: row.transcript,
  }));
}
