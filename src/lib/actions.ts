"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { nanoid } from "nanoid";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo";
import { db } from "@/db";
import { leads, pros, requests, wizardDrafts } from "@/db/schema";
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
  notifyProWelcome,
  notifyRequestCreated,
} from "@/lib/notifications";
import { createLoginLink, WELCOME_LINK_DAYS } from "@/lib/pro/auth";
import { offerRequestToLeads } from "@/lib/pro/lead-offers";
import { setTextsPaused } from "@/lib/sms-pause";
import { releaseFixersOnCancel } from "@/lib/pro/offer-release";
import { offerRequestToPros } from "@/lib/pro/offers";
import { triageRequest } from "@/lib/triage";
import {
  AdminError,
  closeAbandonedRequests,
  confirmVisit,
  createProLoginLink,
  sendProWelcome,
  sendReply,
  setRequestStatus,
  updatePro,
  resendFixerConfirmation,
} from "@/lib/admin-service";
import {
  checkAdminPassword,
  clearAdminSession,
  isAdminAuthenticated,
  setAdminSession,
} from "@/lib/admin-auth";
import { rateLimitAction } from "@/lib/rate-limit";
import {
  adminCloseOut,
  adminSendReviewRequest,
  reportProblem,
  setReviewHidden,
  submitReview,
} from "@/lib/closeout/service";
import { cleanFinalPrice } from "@/lib/closeout/texts";
import { attributionSchema } from "@/lib/attribution";
import { waitlistSource } from "@/lib/service-area";
import { syncRequestJob } from "@/lib/pro/request-job";
import {
  answerCustomerOffer,
  askOtherTime,
  sendOfferToCustomer,
} from "@/lib/pro/customer-offers";
import { answerVisitChange } from "@/lib/pro/visit-changes";
import { trackPro, trackRequest } from "@/lib/server-analytics";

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
  trackRequest(row, "request_created", {
    problems: row.problems,
    problem_count: row.problems.length,
    urgency: row.urgency,
    locale: row.locale,
    medium: row.sourceMedium,
    campaign: row.sourceCampaign,
    referrer_host: row.referrerHost,
    landing_path: row.landingPath,
    has_photos: Boolean(row.imageUrls?.length),
    ai_done: row.aiDone,
    ai_answers: (row.aiTranscript ?? []).filter((m) => m.role === "user")
      .length,
    price_from: row.aiPriceFrom ?? row.estimatedPriceFrom,
    price_to: row.aiPriceTo ?? row.estimatedPriceTo,
    marketing_consent: row.marketingConsent,
  });
  // The admin AI reads the request after the customer already has their
  // status page, then alerts ops with its summary and a drafted reply.
  after(async () => {
    const triaged = await triageRequest(row);
    await notifyOpsRequestCreated(triaged);
    // Signed-up fixers of that trade hear about the job by email at once.
    try {
      await offerRequestToPros(triaged);
    } catch (error) {
      console.error("offerRequestToPros failed", error);
    }
    // Fixers who have not signed up yet get the same job by SMS.
    try {
      await offerRequestToLeads(triaged);
    } catch (error) {
      console.error("offerRequestToLeads failed", error);
    }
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

    trackPro(row, "pro_signed_up", {
      kind: existing ? "updated" : "new",
      trades: row.trades,
      areas: row.areas,
      availability: row.availability,
      has_email: Boolean(row.email),
      has_note: Boolean(row.note),
    });
    try {
      await notifyProSignup(row, existing ? "updated" : "new");
    } catch (error) {
      // The row is saved; a Telegram hiccup must not fail the sign-up.
      console.error("notifyProSignup failed", error);
    }
    // Welcome only a first sign-up: a re-submit is the fixer editing details.
    if (!existing && row.email) {
      try {
        const link = await createLoginLink(
          row.id,
          WELCOME_LINK_DAYS * 24 * 60 * 60_000,
        );
        await notifyProWelcome(row, link);
      } catch (error) {
        console.error("notifyProWelcome failed", error);
      }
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
  await releaseFixersOnCancel(existing);
  trackRequest(updated, "request_status_changed", {
    status: "cancelled",
    from: existing.status,
    by: "customer",
    has_reason: Boolean(reason),
  });
  await syncRequestJob(updated);
  revalidatePath(STATUS_PAGE_ROUTE, "page");
  return { ok: true };
}

/** The customer's yes or no to a fixer's offer, from their status page. */
export async function answerCustomerOfferAction(formData: FormData) {
  const publicCode = String(formData.get("publicCode") ?? "");
  const offerId = String(formData.get("offerId") ?? "");
  const answer = formData.get("answer");
  if (answer !== "accepted" && answer !== "declined" && answer !== "retime") {
    return { error: "notFound" };
  }

  // Same budget as cancelling: it also stops codes being guessed here.
  const budget = await rateLimitAction("cancel", CANCEL_RULES);
  if (!budget.ok) return { error: "tooManyRequests" };

  if (answer === "retime") {
    return askOtherTime(publicCode, offerId, {
      date: String(formData.get("date") ?? ""),
      window: String(formData.get("window") ?? ""),
    });
  }

  return answerCustomerOffer(publicCode, offerId, answer === "accepted");
}

/** The customer's yes or no to the fixer's new visit time. */
export async function answerVisitChangeAction(formData: FormData) {
  const answer = formData.get("answer");
  if (answer !== "agreed" && answer !== "refused") return { error: "notFound" };
  const budget = await rateLimitAction("cancel", CANCEL_RULES);
  if (!budget.ok) return { error: "tooManyRequests" };
  try {
    return await answerVisitChange(
      String(formData.get("publicCode") ?? ""),
      String(formData.get("changeId") ?? ""),
      answer === "agreed",
    );
  } catch (error) {
    console.error("answerVisitChangeAction failed", error);
    return { error: "saveFailed" };
  }
}

/** The customer's review of a finished job, from their status page. */
export async function submitReviewAction(formData: FormData) {
  const budget = await rateLimitAction("cancel", CANCEL_RULES);
  if (!budget.ok) return { error: "tooManyRequests" };
  try {
    return await submitReview(String(formData.get("publicCode") ?? ""), {
      rating: formData.get("rating"),
      text: formData.get("text"),
    });
  } catch (error) {
    console.error("submitReviewAction failed", error);
    return { error: "saveFailed" };
  }
}

/** "The pro did not come" / "the job was not done", from the status page. */
export async function reportProblemAction(formData: FormData) {
  const budget = await rateLimitAction("cancel", CANCEL_RULES);
  if (!budget.ok) return { error: "tooManyRequests" };
  try {
    return await reportProblem(
      String(formData.get("publicCode") ?? ""),
      formData.get("kind"),
    );
  } catch (error) {
    console.error("reportProblemAction failed", error);
    return { error: "saveFailed" };
  }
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

/** Sends the admin back to the request with a fixed message when refused. */
function backWithProblem(path: string, error: unknown, anchor = ""): never {
  if (error instanceof AdminError && error.problem) {
    redirect(`${path}?problem=${error.problem}${anchor}`);
  }
  throw error;
}

function revalidateRequest(id: string) {
  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
  revalidatePath(STATUS_PAGE_ROUTE, "page");
}

export async function adminUpdateStatusAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  // "Quiet" closes the request without the cancellation email and SMS.
  const quiet = formData.get("quiet") === "on";
  if (!id) return;

  try {
    await setRequestStatus({
      ref: id,
      status,
      // Only the full form on the request screen carries the notes box; the
      // one-tap buttons must not wipe the notes.
      adminNotes: formData.has("adminNotes")
        ? String(formData.get("adminNotes") ?? "")
        : undefined,
      cancelReason: String(formData.get("cancelReason") ?? ""),
      notifyCustomer: !quiet,
    });
  } catch (error) {
    if (error instanceof AdminError && !error.problem) return;
    backWithProblem(`/admin/${id}`, error, "#status-notes");
  }
  revalidateRequest(id);
}

/** Bulk "close quietly" for requests nobody answered in time. */
export async function adminCloseAbandonedAction() {
  await requireAdmin();
  await closeAbandonedRequests();
  revalidatePath("/admin");
  revalidatePath(STATUS_PAGE_ROUTE, "page");
}

/** The admin switch that stops or resumes every text the site sends. */
export async function adminSetTextsPausedAction(formData: FormData) {
  await requireAdmin();
  await setTextsPaused(formData.get("paused") === "1", "admin page");
  revalidatePath("/admin");
}

export async function adminConfirmVisitAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const proId = text("proId");

  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.id, id))
    .limit(1);
  if (!existing) return;

  // Picking a different signed-up fixer replaces whatever name and phone were
  // typed before; otherwise typed values win and the fixer fills the blanks.
  const switched = Boolean(proId) && proId !== existing.proId;

  try {
    await confirmVisit({
      ref: id,
      arrivalWindow: text("arrivalWindow"),
      proId: proId || undefined,
      fixerName: switched ? undefined : text("meistrasName"),
      fixerPhone: switched ? undefined : text("meistrasPhone"),
      fixerRole: text("meistrasRole"),
      noteToCustomer: text("meistrasNote"),
      notify: formData.get("renotify") === "on",
    });
  } catch (error) {
    if (error instanceof AdminError && !error.problem) return;
    backWithProblem(`/admin/${id}`, error, "#confirm");
  }
  revalidateRequest(id);
  redirect(`/admin/${id}?visit=confirmed`);
}

/** Texts the booked fixer again that the job is theirs. */
export async function adminResendFixerConfirmationAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  let sent = false;
  try {
    const told = await resendFixerConfirmation(id);
    sent = told.sms || told.email;
  } catch (error) {
    if (!(error instanceof AdminError)) throw error;
  }
  revalidateRequest(id);
  redirect(`/admin/${id}?fixer=${sent ? "told" : "failed"}#texts`);
}

/** Closes a visit by hand: done with the final price, or not done. */
export async function adminCloseOutAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const outcome = formData.get("outcome");
  if (
    !id ||
    (outcome !== "done" &&
      outcome !== "fixer_no_show" &&
      outcome !== "customer_cancelled")
  ) {
    return;
  }
  const typed = String(formData.get("price") ?? "").trim();
  const price = typed ? cleanFinalPrice(typed) : null;
  let result = "refused";
  if (!(outcome === "done" && typed && price === null)) {
    try {
      const closed = await adminCloseOut({
        ref: id,
        outcome,
        finalPrice: price,
        askReview: formData.get("askReview") === "on",
      });
      result =
        outcome !== "done"
          ? "notdone"
          : typeof closed.review === "object"
            ? closed.review.email || closed.review.sms
              ? "done-asked"
              : "done-askfailed"
            : "done";
    } catch (error) {
      if (!(error instanceof AdminError)) throw error;
    }
  } else {
    result = "badprice";
  }
  revalidateRequest(id);
  redirect(`/admin/${id}?closeout=${result}#closeout`);
}

/** Asks the customer of a finished job for a review. */
export async function adminSendReviewRequestAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  let result = "asked";
  try {
    await adminSendReviewRequest(id);
  } catch (error) {
    if (!(error instanceof AdminError)) throw error;
    result = "askrefused";
  }
  revalidateRequest(id);
  redirect(`/admin/${id}?closeout=${result}#closeout`);
}

/** Takes a review off the public site, or puts it back. */
export async function adminSetReviewHiddenAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  try {
    await setReviewHidden(id, formData.get("hidden") === "1");
  } catch (error) {
    if (!(error instanceof AdminError)) throw error;
  }
  revalidateRequest(id);
  redirect(`/admin/${id}#closeout`);
}

/** Passes a fixer's accepted offer on to the customer by hand. */
export async function adminSendOfferToCustomerAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const proId = String(formData.get("proId") ?? "");
  if (!id || !proId) return;
  const result = await sendOfferToCustomer({
    requestId: id,
    proId,
    again: formData.get("again") === "on",
  });
  revalidateRequest(id);
  redirect(
    `/admin/${id}?offer=${result.sent ? (result.sms || result.email ? "sent" : "shown") : "refused"}#offers`,
  );
}

/**
 * Sends the (possibly edited) AI draft to the customer. This is the one tap
 * the admin keeps: nothing reaches a customer without it.
 */
export async function adminSendReplyAction(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const text = String(formData.get("reply") ?? "").trim();
  if (!id || !text) return;

  let delivered = false;
  try {
    const result = await sendReply({
      ref: id,
      text,
      sms: formData.get("sms") === "on",
    });
    delivered = result.delivered;
  } catch (error) {
    if (error instanceof AdminError && !error.problem) return;
    backWithProblem(`/admin/${id}`, error, "#reply");
  }

  revalidateRequest(id);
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
  try {
    await updatePro({
      id,
      status: String(formData.get("status") ?? ""),
      adminNotes: String(formData.get("adminNotes") ?? ""),
    });
  } catch (error) {
    if (error instanceof AdminError) return;
    throw error;
  }

  revalidatePath("/admin/pros");
  revalidatePath(`/admin/pros/${id}`);
}

export type ProWelcomeState = { sent?: boolean; error?: string };

/** Re-sends the welcome email with a fresh dashboard link. */
export async function adminSendProWelcomeAction(
  _prev: ProWelcomeState,
  formData: FormData,
): Promise<ProWelcomeState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  try {
    await sendProWelcome(id);
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    throw error;
  }
  revalidatePath(`/admin/pros/${id}`);
  return { sent: true };
}

export type ProLoginLinkState = { link?: string; error?: string };

/**
 * A one-time dashboard link the admin can hand to a fixer over any channel.
 * It is returned to the form once and only its hash is stored, so it never
 * lands in a URL or a log. Paused and rejected fixers get none.
 */
export async function adminCreateProLoginLinkAction(
  _prev: ProLoginLinkState,
  formData: FormData,
): Promise<ProLoginLinkState> {
  await requireAdmin();
  try {
    return { link: await createProLoginLink(String(formData.get("id") ?? "")) };
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    throw error;
  }
}
