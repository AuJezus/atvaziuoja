import { createHmac, timingSafeEqual } from "node:crypto";
import { and, desc, eq, inArray, like, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { proTradeIds } from "@/config/pro-options";
import { db } from "@/db";
import {
  fixerLeads,
  leadOffers,
  leads,
  proOffers,
  pros,
  proSessions,
  proStatuses,
  requests,
  requestStatuses,
  type Pro,
  type ProStatus,
  type Request,
  type RequestStatus,
} from "@/db/schema";
import { isAbandoned } from "@/lib/admin-queue";
import {
  adminProblems,
  dropsVisit,
  fixerIsOn,
  isClosed,
  statusChangeProblem,
  type AdminProblem,
  isTestPro,
} from "@/lib/admin-rules";
import {
  ADMIN_LINK_DAYS,
  createLoginLink,
  revokeProAccess,
  WELCOME_LINK_DAYS,
} from "@/lib/pro/auth";
import {
  notifyCancelled,
  notifyProJobConfirmed,
  notifyProWelcome,
  notifyVisitConfirmed,
  sendCustomerReply,
} from "@/lib/notifications";
import { getAppUrl } from "@/lib/app-url";
import { offerUrl, offerView, quoteForRequest } from "@/lib/pro/offers";
import { arrivalTimeOf } from "@/lib/pro/customer-offer-texts";
import {
  releaseFixersOnCancel,
  releaseOtherFixers,
} from "@/lib/pro/offer-release";
import { fixerVisitTime, syncRequestJob } from "@/lib/pro/request-job";
import { gatewayTextsTo, smsGatewayConfig } from "@/lib/sms-gateway";
import { trackPro, trackRequest } from "@/lib/server-analytics";
import { triageRequest } from "@/lib/triage";
import { proAreaLabel, proWaitlistAreas } from "@/config/pro-options";
import { cityFromWaitlistSource, waitlistCities } from "@/lib/service-area";

/**
 * Admin operations with no session or form attached, so the admin screens and
 * the remote admin tools (/api/mcp) do the same thing the same way. Callers
 * are responsible for checking who is asking.
 */

export class AdminError extends Error {
  /** Set when the admin screens have a fixed message for this refusal. */
  problem?: AdminProblem;
}

function hoursSince(date: Date) {
  return Math.round((Date.now() - date.getTime()) / 360_000) / 10;
}

function refuse(problem: AdminProblem): never {
  const error = new AdminError(adminProblems[problem]);
  error.problem = problem;
  throw error;
}

const MAX_REPLY_CHARS = 1_000;

function stamp(now = new Date()) {
  return `${now.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function withNote(existing: string | null, note: string | null | undefined) {
  const text = note?.trim();
  if (!text) return existing;
  return [existing, `[${stamp()}] ${text}`].filter(Boolean).join("\n\n");
}

/**
 * The remote admin token. Derived from ADMIN_PASSWORD so there is nothing
 * extra to configure, and changing the password revokes it. ADMIN_API_TOKEN
 * overrides it when set.
 */
export function adminApiToken() {
  const explicit = process.env.ADMIN_API_TOKEN?.trim();
  if (explicit) return explicit;
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return null;
  return createHmac("sha256", password)
    .update("atvaziuoja-remote-admin-v1")
    .digest("hex")
    .slice(0, 48);
}

export function isAdminApiToken(candidate: string) {
  const token = adminApiToken();
  if (!token) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Accepts the public code (ATV-…) in any letter case, or the internal id. */
export async function findRequest(ref: string) {
  const value = ref.trim();
  if (!value)
    throw new AdminError("Give a request code, for example ATV-AB12CD34.");
  const [byCode] = await db
    .select()
    .from(requests)
    .where(eq(requests.publicCode, value.toUpperCase()))
    .limit(1);
  if (byCode) return byCode;
  const [byId] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, value))
    .limit(1);
  if (!byId) throw new AdminError(`No request found for "${value}".`);
  return byId;
}

export async function listRequests(view: "needs" | "closed" | "all") {
  const rows = await db
    .select()
    .from(requests)
    .orderBy(desc(requests.createdAt));
  if (view === "all") return rows;
  const open = (row: Request) =>
    row.status === "new" ||
    row.status === "reviewing" ||
    row.status === "confirmed";
  return rows.filter((row) => (view === "needs" ? open(row) : !open(row)));
}

export async function setRequestStatus(input: {
  ref: string;
  status: string;
  note?: string;
  /** Replaces all admin notes (the notes box on the request screen). */
  adminNotes?: string;
  cancelReason?: string;
  /** Cancelling messages the customer only when this is true. */
  notifyCustomer?: boolean;
  /** A fixer who reported the cancellation and needs no text about it. */
  fixerWhoKnows?: string | null;
}) {
  if (!requestStatuses.includes(input.status as RequestStatus)) {
    throw new AdminError(
      `Status must be one of: ${requestStatuses.join(", ")}.`,
    );
  }
  const status = input.status as RequestStatus;
  const existing = await findRequest(input.ref);
  const problem = statusChangeProblem(existing, status);
  if (problem) refuse(problem);

  // The fixer fell through: take the visit off their calendar and clear the
  // promise, so nobody confirms the old name again by accident.
  const dropped = dropsVisit(existing.status, status);
  const baseNotes =
    input.adminNotes !== undefined
      ? input.adminNotes.trim() || null
      : existing.adminNotes;
  const notes = withNote(
    dropped
      ? withNote(
          baseNotes,
          `Visit with ${existing.meistrasName ?? "the fixer"} (${existing.arrivalWindow ?? "no time"}) was taken back; customer not messaged.`,
        )
      : baseNotes,
    input.note,
  );

  const [updated] = await db
    .update(requests)
    .set({
      status,
      adminNotes: notes,
      cancelReason:
        status === "cancelled"
          ? // Shown to the customer (status page, SMS), so there is no
            // English default: blank means no reason is shown.
            input.cancelReason?.trim() || existing.cancelReason || null
          : existing.cancelReason,
      ...(dropped
        ? {
            proId: null,
            meistrasName: null,
            meistrasPhone: null,
            meistrasNote: null,
            arrivalWindow: null,
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(requests.id, existing.id))
    .returning();

  const notified =
    status === "cancelled" &&
    existing.status !== "cancelled" &&
    input.notifyCustomer === true;
  if (notified) await notifyCancelled(updated, "admin");
  // Fixers who said yes hear the job is off, however quietly it was closed.
  if (status === "cancelled" && existing.status !== "cancelled") {
    await releaseFixersOnCancel(existing, { knows: input.fixerWhoKnows });
  }
  if (status !== existing.status) {
    trackRequest(updated, "request_status_changed", {
      status,
      from: existing.status,
      by: "admin",
      hours_since_created: hoursSince(existing.createdAt),
    });
  }
  await syncRequestJob(updated);
  return { request: updated, customerNotified: notified };
}

export async function addRequestNote(ref: string, note: string) {
  const existing = await findRequest(ref);
  if (!note.trim()) throw new AdminError("The note is empty.");
  const [updated] = await db
    .update(requests)
    .set({ adminNotes: withNote(existing.adminNotes, note) })
    .where(eq(requests.id, existing.id))
    .returning();
  return updated;
}

export async function saveReplyDraft(ref: string, text: string) {
  const existing = await findRequest(ref);
  const draft = text.trim().slice(0, MAX_REPLY_CHARS);
  if (!draft) throw new AdminError("The draft is empty.");
  const [updated] = await db
    .update(requests)
    .set({ replyDraft: draft })
    .where(eq(requests.id, existing.id))
    .returning();
  return updated;
}

/** Sends `text`, or the stored draft, to the customer by email (and SMS). */
export async function sendReply(input: {
  ref: string;
  text?: string;
  sms?: boolean;
}) {
  const existing = await findRequest(input.ref);
  if (isClosed(existing.status)) refuse("closed");
  const text = (input.text ?? existing.replyDraft ?? "")
    .trim()
    .slice(0, MAX_REPLY_CHARS);
  if (!text)
    throw new AdminError("There is no reply text and no stored draft.");

  const sent = await sendCustomerReply(existing, text, {
    sms: input.sms === true,
  });
  const delivered = sent.email || sent.sms;
  const channels = [sent.email ? "email" : null, sent.sms ? "SMS" : null]
    .filter(Boolean)
    .join(" + ");

  const [updated] = await db
    .update(requests)
    .set({
      replyDraft: text,
      ...(delivered
        ? {
            replySentAt: new Date(),
            // Replying is the start of working on it.
            status: existing.status === "new" ? "reviewing" : existing.status,
            adminNotes: withNote(
              existing.adminNotes,
              `Reply sent by ${channels}: ${text}`,
            ),
            updatedAt: new Date(),
          }
        : {}),
    })
    .where(eq(requests.id, existing.id))
    .returning();

  return { request: updated, delivered, email: sent.email, sms: sent.sms };
}

/**
 * Tells the booked fixer the job is theirs. The link is their own offer page
 * when they answered an offer (it signs them in), otherwise the dashboard.
 */
async function tellFixerJobIsTheirs(pro: Pro, request: Request) {
  const [offer] = await db
    .select({ token: proOffers.token })
    .from(proOffers)
    .where(
      and(eq(proOffers.requestId, request.id), eq(proOffers.proId, pro.id)),
    )
    .limit(1);
  // The agreed hour when there is one; otherwise the customer's wish.
  const agreed = arrivalTimeOf(request.arrivalWindow)
    ? fixerVisitTime(request)
    : null;
  return notifyProJobConfirmed(
    pro,
    request,
    agreed ?? offerView(request).when,
    offer ? offerUrl(offer.token) : `${getAppUrl()}/paskyra`,
  );
}

/**
 * Texts (and emails) the booked fixer once more that the job is theirs, for
 * when the first text did not reach them.
 */
export async function resendFixerConfirmation(ref: string) {
  const request = await findRequest(ref);
  if (request.status !== "confirmed" || !request.proId) {
    throw new AdminError(
      "Nothing was sent: this request has no confirmed signed-up fixer.",
    );
  }
  const [pro] = await db
    .select()
    .from(pros)
    .where(eq(pros.id, request.proId))
    .limit(1);
  if (!pro) throw new AdminError("Nothing was sent: the fixer is gone.");
  const told = await tellFixerJobIsTheirs(pro, request);
  await db
    .update(requests)
    .set({
      adminNotes: withNote(
        request.adminNotes,
        told.sms || told.email
          ? `Job confirmation sent again to ${pro.name} (${[told.sms ? "SMS" : null, told.email ? "email" : null].filter(Boolean).join(" + ")})`
          : `Job confirmation to ${pro.name} could not be sent again`,
      ),
    })
    .where(eq(requests.id, request.id));
  return { fixer: pro.name, phone: pro.phone, ...told };
}

/**
 * What the business phone did with the last day's texts to these numbers.
 * Null when texts do not go through the phone or it cannot be asked.
 */
export async function recentTexts(phones: string[]) {
  const config = smsGatewayConfig();
  if (!config) return null;
  const since = new Date(Date.now() - 24 * 3_600_000);
  try {
    return await Promise.all(
      [...new Set(phones.filter(Boolean))].map(async (phone) => ({
        phone,
        texts: await gatewayTextsTo(config, phone, since),
      })),
    );
  } catch (error) {
    console.error("[recent texts failed]", error);
    return null;
  }
}

export async function confirmVisit(input: {
  ref: string;
  arrivalWindow: string;
  proId?: string;
  fixerName?: string;
  fixerPhone?: string;
  fixerRole?: string;
  noteToCustomer?: string;
  /**
   * A first confirmation always messages the customer. For a visit that is
   * already confirmed, false saves the change without messaging them again.
   */
  notify?: boolean;
}) {
  const existing = await findRequest(input.ref);
  if (isClosed(existing.status)) refuse("closed");
  const arrivalWindow = input.arrivalWindow.trim();
  const [pro] = input.proId
    ? await db.select().from(pros).where(eq(pros.id, input.proId)).limit(1)
    : [];
  if (input.proId && !pro)
    throw new AdminError(`No fixer with id "${input.proId}".`);
  if (pro && isTestPro(pro))
    throw new AdminError(
      "This is a test fixer and cannot be booked on a customer's request.",
    );
  // A fixer paused after being booked may stay on the visit they already have.
  if (pro && !fixerIsOn(pro.status) && pro.id !== existing.proId)
    refuse("fixer-off");

  const name = input.fixerName?.trim() || pro?.name || "";
  const phone = input.fixerPhone?.trim() || pro?.phone || "";
  if (!name || !arrivalWindow) refuse("needs-fixer");

  const [updated] = await db
    .update(requests)
    .set({
      status: "confirmed",
      proId: pro?.id ?? null,
      meistrasName: name,
      meistrasRole: input.fixerRole?.trim() || existing.meistrasRole,
      meistrasPhone: phone || null,
      arrivalWindow,
      meistrasNote: input.noteToCustomer?.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(requests.id, existing.id))
    .returning();

  const notified = existing.status !== "confirmed" || input.notify !== false;
  if (notified)
    await notifyVisitConfirmed(updated, await quoteForRequest(updated));
  if (existing.status !== "confirmed") {
    trackRequest(updated, "visit_confirmed", {
      with_signed_up_fixer: Boolean(pro),
      hours_since_created: hoursSince(existing.createdAt),
    });
  }
  await syncRequestJob(updated);

  // The fixer hears about it too, once, when the visit becomes theirs.
  let fixerTold: { sms: boolean; email: boolean } | null = null;
  if (pro && (existing.status !== "confirmed" || existing.proId !== pro.id)) {
    try {
      fixerTold = await tellFixerJobIsTheirs(pro, updated);
    } catch (error) {
      console.error("notifyProJobConfirmed failed", error);
      fixerTold = { sms: false, email: false };
    }
  }
  // Everyone else who said yes hears the customer chose another fixer.
  if (existing.status !== "confirmed") await releaseOtherFixers(updated);
  return { request: updated, customerNotified: notified, fixerTold };
}

/**
 * Closes every request that sat unanswered past ABANDONED_AFTER_DAYS, without
 * messaging the customers: a cancellation SMS long after the fact helps nobody.
 */
export async function closeAbandonedRequests() {
  const now = Date.now();
  const open = await db
    .select()
    .from(requests)
    .where(inArray(requests.status, ["new", "reviewing"]));
  const closed: string[] = [];

  for (const row of open.filter((entry) => isAbandoned(entry, now))) {
    const [updated] = await db
      .update(requests)
      .set({
        status: "cancelled",
        // No reason: the customer's status page would show it.
        cancelReason: null,
        adminNotes: withNote(
          row.adminNotes,
          `Closed quietly as abandoned (was "${row.status}", customer not messaged).`,
        ),
        updatedAt: new Date(now),
      })
      .where(eq(requests.id, row.id))
      .returning();
    trackRequest(updated, "request_status_changed", {
      status: "cancelled",
      from: row.status,
      by: "admin",
      abandoned: true,
    });
    await releaseFixersOnCancel(row);
    await syncRequestJob(updated);
    closed.push(updated.publicCode);
  }
  return closed;
}

export async function retriage(ref: string, replaceDraft: boolean) {
  return triageRequest(await findRequest(ref), { replaceDraft });
}

export async function listPros() {
  return db.select().from(pros).orderBy(desc(pros.createdAt));
}

/**
 * When each fixer last signed in to the dashboard, by fixer id. Read from
 * live sessions, so a fixer who signed out or was away 60 days is missing.
 */
export async function proLastSignIns() {
  const rows = await db
    .select({
      proId: proSessions.proId,
      last: sql<number>`max(${proSessions.createdAt})`,
    })
    .from(proSessions)
    .groupBy(proSessions.proId);
  return new Map(rows.map((row) => [row.proId, new Date(row.last)]));
}

const LT_MOBILE = /^(?:\+370|370|8|0)6\d{7}$/;

export type FixerLeadInput = {
  name: string;
  phone: string;
  trades: string[];
  onlyProblems?: string[];
  source?: string;
};

/**
 * Adds fixers found from public listings as SMS leads. Only Lithuanian
 * mobile numbers are kept; known phones (leads or signed-up fixers) and
 * unknown trades are skipped.
 */
export async function importFixerLeads(rows: FixerLeadInput[]) {
  const tradeIds = new Set<string>(proTradeIds);
  const known = new Set([
    ...(await db.select({ phone: fixerLeads.phone }).from(fixerLeads)).map(
      (row) => row.phone,
    ),
    ...(await db.select({ phone: pros.phone }).from(pros)).map(
      (row) => row.phone,
    ),
  ]);
  const skipped: { name: string; reason: string }[] = [];
  let added = 0;
  for (const row of rows) {
    const name = row.name?.trim().slice(0, 120);
    const compact = String(row.phone ?? "").replace(/[\s\-()]/g, "");
    const trades = [...new Set(row.trades ?? [])].filter((id) =>
      tradeIds.has(id),
    );
    if (!name || !LT_MOBILE.test(compact)) {
      skipped.push({ name: name || "?", reason: "not a Lithuanian mobile" });
      continue;
    }
    if (trades.length === 0) {
      skipped.push({ name, reason: "no known trade" });
      continue;
    }
    const phone = `+370${compact.slice(-8)}`;
    if (known.has(phone)) {
      skipped.push({ name, reason: "phone already known" });
      continue;
    }
    known.add(phone);
    await db.insert(fixerLeads).values({
      id: nanoid(12),
      name,
      phone,
      trades,
      onlyProblems: row.onlyProblems?.length ? row.onlyProblems : null,
      source: row.source?.trim().slice(0, 300) || null,
    });
    added += 1;
  }
  return { added, skipped };
}

export async function listFixerLeads() {
  const rows = await db
    .select()
    .from(fixerLeads)
    .orderBy(desc(fixerLeads.createdAt));
  const offers = await db
    .select({ status: leadOffers.status, createdAt: leadOffers.createdAt })
    .from(leadOffers);
  const monthAgo = Date.now() - 30 * 24 * 60 * 60_000;
  return {
    leads: rows,
    sms: {
      total: offers.length,
      last30Days: offers.filter((row) => row.createdAt.getTime() >= monthAgo)
        .length,
      accepted: offers.filter((row) => row.status === "accepted").length,
      declined: offers.filter((row) => row.status === "declined").length,
    },
  };
}

export type WaitlistCity = {
  city: string;
  /** Distinct customer emails left on the request form for this city. */
  customers: number;
  /** Signed-up fixers (not rejected) who work in this city. */
  fixers: number;
};

/**
 * Demand and supply waiting outside Vilnius, per city. Customer addresses
 * that are not one of the named cities are counted under their own city name;
 * fixers who picked "another city" are counted under "Kitas miestas".
 */
export async function getWaitlist(): Promise<{
  cities: WaitlistCity[];
  customerEmails: { city: string; email: string; at: number }[];
}> {
  const [leadRows, proRows] = await Promise.all([
    db
      .select()
      .from(leads)
      .where(like(leads.source, "waitlist:%"))
      .orderBy(desc(leads.createdAt)),
    db
      .select({ name: pros.name, areas: pros.areas, status: pros.status })
      .from(pros),
  ]);

  const byCity = new Map<string, { emails: Set<string>; fixers: number }>();
  const bucket = (city: string) => {
    const known = byCity.get(city);
    if (known) return known;
    const created = { emails: new Set<string>(), fixers: 0 };
    byCity.set(city, created);
    return created;
  };
  for (const city of waitlistCities) bucket(city);

  for (const lead of leadRows) {
    bucket(cityFromWaitlistSource(lead.source) || "?").emails.add(lead.email);
  }
  for (const pro of proRows) {
    if (pro.status === "rejected" || isTestPro(pro)) continue;
    for (const area of proWaitlistAreas) {
      if (pro.areas.includes(area.id)) bucket(proAreaLabel(area.id)).fixers++;
    }
  }

  return {
    cities: [...byCity.entries()]
      .map(([city, entry]) => ({
        city,
        customers: entry.emails.size,
        fixers: entry.fixers,
      }))
      .sort((a, b) => b.customers + b.fixers - (a.customers + a.fixers)),
    customerEmails: leadRows.map((lead) => ({
      city: cityFromWaitlistSource(lead.source) || "?",
      email: lead.email,
      at: lead.createdAt.getTime(),
    })),
  };
}

export async function updatePro(input: {
  id: string;
  status?: string;
  note?: string;
  /** Replaces all admin notes (the notes box on the fixer screen). */
  adminNotes?: string;
}) {
  const [existing] = await db
    .select()
    .from(pros)
    .where(eq(pros.id, input.id))
    .limit(1);
  if (!existing) throw new AdminError(`No fixer with id "${input.id}".`);
  if (input.status && !proStatuses.includes(input.status as ProStatus)) {
    throw new AdminError(`Status must be one of: ${proStatuses.join(", ")}.`);
  }
  const status = (input.status as ProStatus | undefined) ?? existing.status;
  const [updated] = await db
    .update(pros)
    .set({
      status,
      adminNotes: withNote(
        input.adminNotes !== undefined
          ? input.adminNotes.trim() || null
          : existing.adminNotes,
        input.note,
      ),
      updatedAt: new Date(),
    })
    .where(eq(pros.id, existing.id))
    .returning();
  // A fixer who is switched off is signed out, and links already handed to
  // them stop working even if they are switched on again later.
  if (!fixerIsOn(status)) await revokeProAccess(existing.id);
  if (status !== existing.status) {
    trackPro(updated, "pro_status_changed", { status, from: existing.status });
  }
  return updated;
}

/**
 * Sends (or re-sends) the welcome email with a fresh one-tap dashboard link.
 * For fixers who signed up before the email existed or never received it.
 */
export async function sendProWelcome(id: string) {
  const [pro] = await db.select().from(pros).where(eq(pros.id, id)).limit(1);
  if (!pro) throw new AdminError(`No fixer with id "${id}".`);
  if (!fixerIsOn(pro.status)) refuse("no-link");
  if (!pro.email) {
    throw new AdminError(`${pro.name} has no email address on file.`);
  }
  const link = await createLoginLink(
    pro.id,
    WELCOME_LINK_DAYS * 24 * 60 * 60_000,
  );
  if (!(await notifyProWelcome(pro, link))) {
    throw new AdminError(
      "The email provider refused the welcome email. Nothing was sent.",
    );
  }
  const [updated] = await db
    .update(pros)
    .set({
      adminNotes: withNote(pro.adminNotes, "Welcome email sent"),
      updatedAt: new Date(),
    })
    .where(eq(pros.id, pro.id))
    .returning();
  return updated;
}

/** A one-time dashboard link the admin hands to a fixer over any channel. */
export async function createProLoginLink(id: string) {
  const [pro] = await db.select().from(pros).where(eq(pros.id, id)).limit(1);
  if (!pro) throw new AdminError(`No fixer with id "${id}".`);
  if (!fixerIsOn(pro.status)) refuse("no-link");
  return createLoginLink(pro.id, ADMIN_LINK_DAYS * 24 * 60 * 60_000);
}
