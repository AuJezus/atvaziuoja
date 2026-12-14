"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { nanoid } from "nanoid";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo";
import { db } from "@/db";
import {
  leads,
  pros,
  proStatuses,
  requests,
  wizardDrafts,
  type ProStatus,
  type RequestStatus,
} from "@/db/schema";
import {
  normalizeProPhone,
  proSignupSchema,
  type ProSignupInput,
} from "@/lib/pro-schema";
import { createPublicCode, createRequestId } from "@/lib/codes";
import {
  createRequestSchema,
  leadCaptureSchema,
  type CreateRequestInput,
  type LeadCaptureInput,
} from "@/lib/request-schema";
import { timeWindows } from "@/config/catalog";
import {
  notifyCancelled,
  notifyOpsRequestCreated,
  notifyProSignup,
  notifyRequestCreated,
  notifyVisitConfirmed,
  sendCustomerReply,
} from "@/lib/notifications";
import { triageRequest } from "@/lib/triage";
import { closeAbandonedRequests } from "@/lib/admin-service";
import {
  checkAdminPassword,
  clearAdminSession,
  isAdminAuthenticated,
  setAdminSession,
} from "@/lib/admin-auth";
import { rateLimitAction } from "@/lib/rate-limit";
import { attributionSchema } from "@/lib/attribution";
import { waitlistSource } from "@/lib/service-area";
import { ADMIN_LINK_DAYS, createLoginLink } from "@/lib/pro/auth";
import { syncRequestJob } from "@/lib/pro/request-job";

const STATUS_PAGE_ROUTE = "/[locale]/uzklausa/[code]";

/** Hero email capture: cheap, but an open door to the leads table. */
const LEAD_RULES = [
  { limit: 5, windowMs: 10 * 60_000 },
  { limit: 20, windowMs: 24 * 60 * 60_000 },
];

/** Each submitted request fans out to Telegram, email and SMS — all billable. */
const REQUEST_RULES = [
  { limit: 3, windowMs: 10 * 60_000 },
  { limit: 10, windowMs: 24 * 60 * 60_000 },
];

const CANCEL_RULES = [
  { limit: 5, windowMs: 10 * 60_000 },
  { limit: 20, windowMs: 24 * 60 * 60_000 },
];

/** Each sign-up writes a row and pings Telegram. */
const PRO_SIGNUP_RULES = [
  { limit: 5, windowMs: 10 * 60_000 },
  { limit: 15, windowMs: 24 * 60 * 60_000 },
];

/** Slows password guessing against /admin to a crawl. */
const ADMIN_LOGIN_RULES = [
  { limit: 5, windowMs: 5 * 60_000 },
  { limit: 20, windowMs: 60 * 60_000 },
];

function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && routing.locales.includes(value as Locale);
}

function resolveTimeBounds(data: CreateRequestInput) {
  if (data.preferredTimeWindow === "custom") {
    return {
      timeFrom: data.timeFrom || null,
      timeTo: data.timeTo || null,
    };
  }
  const preset = timeWindows.find((tw) => tw.id === data.preferredTimeWindow);
  return {
    timeFrom: preset?.from || null,
    timeTo: preset?.to || null,
  };
}

export async function createLeadAction(input: LeadCaptureInput) {
  const parsed = leadCaptureSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "emailInvalid" };
  }

  // Over budget: skip the insert but still report success. The lead is
  // optional, so a real person retrying the hero form keeps moving into the
  // wizard while a bot gets no signal that it was blocked.
  const budget = await rateLimitAction("lead", LEAD_RULES);
  if (!budget.ok) return { ok: true as const };

  const email = parsed.data.email.trim().toLowerCase();
  try {
    await db.insert(leads).values({
      id: nanoid(),
      email,
      category: parsed.data.category ?? null,
      source:
        parsed.data.source === "waitlist"
          ? waitlistSource(parsed.data.city ?? "")
          : (parsed.data.source ?? "hero"),
      marketingConsent: false,
      createdAt: new Date(),
    });
  } catch (error) {
    // Lead capture is best-effort — never block entry into the wizard.
    console.error("createLeadAction insert failed", error);
  }

  return { ok: true as const };
}

export async function createRequestAction(
  input: CreateRequestInput,
  locale?: string,
  draftId?: string,
  attribution?: unknown,
) {
  const parsed = createRequestSchema.safeParse(input);
  if (!parsed.success) {
    // Error message keys from the schema; translated by the wizard.
    return {
      error: parsed.error.issues[0]?.message ?? "checkForm",
    };
  }

  const budget = await rateLimitAction("request", REQUEST_RULES);
  if (!budget.ok) return { error: "tooManyRequests" };

  const data = parsed.data;
  const id = createRequestId();
  const publicCode = createPublicCode();
  const { timeFrom, timeTo } = resolveTimeBounds(data);
  const now = new Date();
  // Optional and client-supplied: drop it silently if it does not validate.
  const origin = attributionSchema.safeParse(attribution);

  const [row] = await db
    .insert(requests)
    .values({
      id,
      publicCode,
      category: data.category,
      problems: data.problems,
      description: data.description?.trim() || null,
      urgency: data.urgency,
      address: data.address.trim(),
      city: data.addressStructured?.city?.trim() || "Vilnius",
      addressStructured: data.addressStructured ?? null,
      lat: data.lat ?? null,
      lon: data.lon ?? null,
      entranceCode: data.entranceCode?.trim() || null,
      entryInstructions: data.entryInstructions?.trim() || null,
      preferredDate: data.preferredDate || null,
      preferredTimeWindow: data.preferredTimeWindow || null,
      timeFrom,
      timeTo,
      imageUrls: data.imageUrls?.length ? data.imageUrls : null,
      aiSummary: data.aiSummary?.trim() || null,
      aiSummaryLt: data.aiSummaryLt?.trim() || null,
      aiPriceFrom: data.aiPriceFrom ?? null,
      aiPriceTo: data.aiPriceTo ?? null,
      aiDurationFrom: data.aiDurationFrom ?? null,
      aiDurationTo: data.aiDurationTo ?? null,
      aiDurationUnit: data.aiDurationUnit ?? null,
      aiTranscript: data.aiTranscript?.length ? data.aiTranscript : null,
      aiFacts: data.aiFacts?.length ? data.aiFacts : null,
      aiDone: data.aiDone ?? false,
      estimatedPriceFrom: data.estimatedPriceFrom ?? null,
      estimatedPriceTo: data.estimatedPriceTo ?? null,
      estimatedDurationFrom: data.estimatedDurationFrom ?? null,
      estimatedDurationTo: data.estimatedDurationTo ?? null,
      estimatedDurationUnit: data.estimatedDurationUnit ?? null,
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: data.email.trim().toLowerCase(),
      note: data.note?.trim() || null,
      acceptedTermsAt: now,
      acceptedPrivacyAt: now,
      marketingConsent: data.marketingConsent ?? false,
      status: "new",
      locale: isLocale(locale) ? locale : routing.defaultLocale,
      source: origin.success ? origin.data.source : null,
      sourceMedium: origin.success ? origin.data.medium : null,
      sourceCampaign: origin.success ? origin.data.campaign : null,
      referrerHost: origin.success ? origin.data.referrerHost : null,
      landingPath: origin.success ? origin.data.landingPath : null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (draftId) {
    await db.delete(wizardDrafts).where(eq(wizardDrafts.id, draftId));
  }

  await notifyRequestCreated(row);
  // The admin AI reads the request after the customer already has their
  // status page, then alerts ops with its summary and a drafted reply.
  after(async () => {
    const triaged = await triageRequest(row);
    await notifyOpsRequestCreated(triaged);
  });
  // ?submitted=1 triggers the Google Ads lead-form conversion on the status page.
  redirect(
    `${localePath(isLocale(locale) ? locale : routing.defaultLocale, {
      pathname: "/uzklausa/[code]",
      params: { code: publicCode },
    })}?submitted=1`,
  );
}

export async function createProAction(input: ProSignupInput, locale?: string) {
  const parsed = proSignupSchema.safeParse(input);
  if (!parsed.success) {
    // Error keys under "pros.errors"; translated by the sign-up form.
    return { error: parsed.error.issues[0]?.message ?? "checkForm" };
  }

  const data = parsed.data;
  // Honeypot filled: pretend it worked so the bot gets no signal.
  if (data.website) return { ok: true as const };

  const budget = await rateLimitAction("pro-signup", PRO_SIGNUP_RULES);
  if (!budget.ok) return { error: "tooManyRequests" };

  const phone = normalizeProPhone(data.phone);
  const now = new Date();
  const fields = {
    name: data.name,
    email: data.email?.toLowerCase() || null,
    trades: data.trades,
    areas: data.areas,
    availability: data.availability,
    note: data.note || null,
    locale: isLocale(locale) ? locale : routing.defaultLocale,
    offersConsentAt: now,
    updatedAt: now,
  };

  try {
    const [existing] = await db
      .select({ id: pros.id })
      .from(pros)
      .where(eq(pros.phone, phone))
      .limit(1);

    // Same phone again = the pro updating their details. Status and admin
    // notes are ours, so a re-submit never touches them.
    const [row] = await db
      .insert(pros)
      .values({ id: nanoid(), phone, status: "new", createdAt: now, ...fields })
      .onConflictDoUpdate({ target: pros.phone, set: fields })
      .returning();

    try {
      await notifyProSignup(row, existing ? "updated" : "new");
    } catch (error) {
      // The row is saved; a Telegram hiccup must not fail the sign-up.
      console.error("notifyProSignup failed", error);
    }
  } catch (error) {
    console.error("createProAction failed", error);
    return { error: "saveFailed" };
  }

  revalidatePath("/admin/pros");
  return { ok: true as const };
}

export async function cancelRequestAction(formData: FormData) {
  const publicCode = String(formData.get("publicCode") ?? "");
  const reason = String(formData.get("reason") ?? "");

  // Also stops public codes being enumerated through the cancel form.
  const budget = await rateLimitAction("cancel", CANCEL_RULES);
  if (!budget.ok) return { error: "tooManyRequests" };

  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.publicCode, publicCode))
    .limit(1);

  // Error keys, translated by the cancel form.
  if (!existing) return { error: "notFound" };
  if (existing.status === "cancelled" || existing.status === "done") {
    return { error: "cannotCancel" };
  }

  const [updated] = await db
    .update(requests)
    .set({
      status: "cancelled",
      cancelReason: reason || null,
      updatedAt: new Date(),
    })
    .where(eq(requests.id, existing.id))
    .returning();

  await notifyCancelled(updated, "customer");
  await syncRequestJob(updated);
  revalidatePath(STATUS_PAGE_ROUTE, "page");
  return { ok: true };
}

export async function adminLoginAction(formData: FormData) {
  const password = String(formData.get("password") ?? "");

  const budget = await rateLimitAction("admin-login", ADMIN_LOGIN_RULES);
  if (!budget.ok) {
    return { error: "Too many attempts. Try again later." };
  }

  if (!checkAdminPassword(password)) {
    return { error: "Incorrect password." };
  }
  await setAdminSession();
  redirect("/admin");
}

export async function adminLogoutAction() {
  await clearAdminSession();
  redirect("/admin/login");
}

async function requireAdmin() {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }
}

export async function adminUpdateStatusAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as RequestStatus;
  const adminNotes = String(formData.get("adminNotes") ?? "");
  // "Quiet" closes the request without the cancellation email and SMS.
  const quiet = formData.get("quiet") === "on";

  const allowed: RequestStatus[] = [
    "new",
    "reviewing",
    "confirmed",
    "done",
    "cancelled",
  ];
  if (!allowed.includes(status)) return;

  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);
  if (!existing) return;

  const [updated] = await db
    .update(requests)
    .set({
      status,
      adminNotes: adminNotes || existing.adminNotes,
      updatedAt: new Date(),
      cancelReason:
        status === "cancelled"
          ? String(formData.get("cancelReason") ?? "Cancelled by admin")
          : existing.cancelReason,
    })
    .where(eq(requests.id, id))
    .returning();

  if (status === "cancelled" && existing.status !== "cancelled" && !quiet) {
    await notifyCancelled(updated, "admin");
  }
  await syncRequestJob(updated);

  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
  revalidatePath(STATUS_PAGE_ROUTE, "page");
}

/** Bulk "close quietly" for requests nobody answered in time. */
export async function adminCloseAbandonedAction() {
  await requireAdmin();
  await closeAbandonedRequests();
  revalidatePath("/admin");
  revalidatePath(STATUS_PAGE_ROUTE, "page");
}

export async function adminConfirmVisitAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const meistrasName = String(formData.get("meistrasName") ?? "").trim();
  const meistrasRole = String(formData.get("meistrasRole") ?? "").trim();
  const meistrasPhone = String(formData.get("meistrasPhone") ?? "").trim();
  const arrivalWindow = String(formData.get("arrivalWindow") ?? "").trim();
  const meistrasNote = String(formData.get("meistrasNote") ?? "").trim();
  const renotify = formData.get("renotify") === "on";
  const proId = String(formData.get("proId") ?? "").trim();

  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);
  if (!existing) return;

  const [pro] = proId
    ? await db.select().from(pros).where(eq(pros.id, proId)).limit(1)
    : [];
  // Picking a different signed-up pro replaces whatever name/phone was typed
  // before; otherwise typed values win and the pro only fills the blanks.
  const switched = Boolean(pro) && pro.id !== existing.proId;
  const name = switched ? pro.name : meistrasName || pro?.name || "";
  const phone = switched ? pro.phone : meistrasPhone || pro?.phone || "";

  if (!name || !arrivalWindow) return;

  const [updated] = await db
    .update(requests)
    .set({
      status: "confirmed",
      proId: pro?.id ?? null,
      meistrasName: name,
      meistrasRole: meistrasRole || null,
      meistrasPhone: phone || null,
      arrivalWindow,
      meistrasNote: meistrasNote || null,
      updatedAt: new Date(),
    })
    .where(eq(requests.id, id))
    .returning();

  if (existing.status !== "confirmed" || renotify) {
    await notifyVisitConfirmed(updated);
  }
  await syncRequestJob(updated);

  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
  revalidatePath(STATUS_PAGE_ROUTE, "page");
}

const MAX_REPLY_CHARS = 1_000;

/**
 * Sends the (possibly edited) AI draft to the customer. This is the one tap
 * the admin keeps: nothing reaches a customer without it.
 */
export async function adminSendReplyAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const text = String(formData.get("reply") ?? "")
    .trim()
    .slice(0, MAX_REPLY_CHARS);
  const sms = formData.get("sms") === "on";

  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);
  if (!existing || !text) return;

  const sent = await sendCustomerReply(existing, text, { sms });
  const delivered = sent.email || sent.sms;
  const channels = [sent.email ? "email" : null, sent.sms ? "SMS" : null]
    .filter(Boolean)
    .join(" + ");
  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");

  await db
    .update(requests)
    .set({
      replyDraft: text,
      ...(delivered
        ? {
            replySentAt: new Date(),
            // Replying is the start of working on it.
            status: existing.status === "new" ? "reviewing" : existing.status,
            adminNotes: [
              existing.adminNotes,
              `[${stamp} UTC] Reply sent by ${channels}: ${text}`,
            ]
              .filter(Boolean)
              .join("\n\n"),
            updatedAt: new Date(),
          }
        : {}),
    })
    .where(eq(requests.id, id));

  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
  revalidatePath(STATUS_PAGE_ROUTE, "page");
  redirect(`/admin/${id}?reply=${delivered ? "sent" : "failed"}#reply`);
}

/** Re-reads the request with AI; `fresh` also replaces the reply draft. */
export async function adminRetriageAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);
  if (!existing) return;

  await triageRequest(existing, {
    replaceDraft: formData.get("fresh") === "on",
  });
  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
}

export async function adminUpdateProAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as ProStatus;
  const adminNotes = String(formData.get("adminNotes") ?? "").trim();

  if (!proStatuses.includes(status)) return;

  await db
    .update(pros)
    .set({ status, adminNotes: adminNotes || null, updatedAt: new Date() })
    .where(eq(pros.id, id));

  revalidatePath("/admin/pros");
  revalidatePath(`/admin/pros/${id}`);
}

export type ProLoginLinkState = { link?: string };

/**
 * A one-time dashboard link the admin can hand to a pro over any channel.
 * It is returned to the form once and only its hash is stored, so it never
 * lands in a URL or a log.
 */
export async function adminCreateProLoginLinkAction(
  _prev: ProLoginLinkState,
  formData: FormData,
): Promise<ProLoginLinkState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const [pro] = await db.select().from(pros).where(eq(pros.id, id)).limit(1);
  if (!pro) return {};

  const link = await createLoginLink(
    pro.id,
    ADMIN_LINK_DAYS * 24 * 60 * 60_000,
  );
  return { link };
}
