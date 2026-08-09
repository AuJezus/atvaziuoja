"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { nanoid } from "nanoid";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo";
import { db } from "@/db";
import { leads, requests, wizardDrafts, type RequestStatus } from "@/db/schema";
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
  notifyRequestCreated,
  notifyVisitConfirmed,
} from "@/lib/notifications";
import {
  checkAdminPassword,
  clearAdminSession,
  isAdminAuthenticated,
  setAdminSession,
} from "@/lib/admin-auth";
import { rateLimitAction } from "@/lib/rate-limit";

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

/** Slows password guessing against /admin to a crawl. */
const ADMIN_LOGIN_RULES = [
  { limit: 5, windowMs: 5 * 60_000 },
  { limit: 20, windowMs: 60 * 60_000 },
];

function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && routing.locales.includes(value as Locale)
  );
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
      source: parsed.data.source ?? "hero",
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
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (draftId) {
    await db.delete(wizardDrafts).where(eq(wizardDrafts.id, draftId));
  }

  await notifyRequestCreated(row);
  // ?submitted=1 triggers the Google Ads lead-form conversion on the status page.
  redirect(
    `${localePath(isLocale(locale) ? locale : routing.defaultLocale, {
      pathname: "/uzklausa/[code]",
      params: { code: publicCode },
    })}?submitted=1`,
  );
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

  if (status === "cancelled" && existing.status !== "cancelled") {
    await notifyCancelled(updated, "admin");
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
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

  if (!meistrasName || !arrivalWindow) return;

  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);
  if (!existing) return;

  const [updated] = await db
    .update(requests)
    .set({
      status: "confirmed",
      meistrasName,
      meistrasRole: meistrasRole || null,
      meistrasPhone: meistrasPhone || null,
      arrivalWindow,
      meistrasNote: meistrasNote || null,
      updatedAt: new Date(),
    })
    .where(eq(requests.id, id))
    .returning();

  if (existing.status !== "confirmed" || renotify) {
    await notifyVisitConfirmed(updated);
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
  revalidatePath(STATUS_PAGE_ROUTE, "page");
}
