import { and, desc, eq, isNotNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { nanoid } from "nanoid";
import { db } from "@/db";
import {
  jobCloseouts,
  proJobs,
  proOffers,
  pros,
  requests,
  reviews,
  type CloseoutVia,
  type JobCloseout,
  type ProJob,
  type Request,
  type Review,
} from "@/db/schema";
import { isTestPro } from "@/lib/admin-rules";
import { AdminError, findRequest, setRequestStatus } from "@/lib/admin-service";
import { getAppUrl } from "@/lib/app-url";
import {
  MAX_ASKS,
  cleanRating,
  cleanReviewText,
  closeoutAskDue,
  readCloseoutReply,
  reviewAuthorName,
} from "@/lib/closeout/texts";
import {
  normalizePhone,
  notifyCustomerReviewRequest,
  notifyOpsCloseoutAsked,
  notifyOpsCustomerReport,
  notifyOpsJobDone,
  notifyOpsJobNotDone,
  notifyOpsReview,
  notifyProCloseoutAsk,
} from "@/lib/notifications";
import {
  arrivalTimeOf,
  customerLocaleOf,
  visitWhen,
} from "@/lib/pro/customer-offer-texts";
import { offerUrl } from "@/lib/pro/offers";
import { syncRequestJob } from "@/lib/pro/request-job";
import {
  addDays,
  dayKey,
  isDayKey,
  timeValue,
  vilniusToMs,
} from "@/lib/pro/time";
import { trackRequest } from "@/lib/server-analytics";

/**
 * The step after a confirmed visit. The booked fixer is asked whether the
 * job is done; their answer (job link, SMS reply, their account, or the
 * admin) closes the request. A finished job asks the customer for a review,
 * and reviews are shown on the site exactly as customers wrote them.
 */

function refreshPages(requestId: string) {
  try {
    revalidatePath("/[locale]/uzklausa/[code]", "page");
    revalidatePath(`/admin/${requestId}`);
    revalidatePath("/admin");
    revalidatePath("/paskyra", "layout");
  } catch {
    // Outside a request (a script, a test) there is nothing to refresh.
  }
}

/** The home page shows reviews, so it is rebuilt when they change. */
function refreshReviews() {
  try {
    revalidatePath("/[locale]", "page");
  } catch {
    // Outside a request there is nothing to refresh.
  }
}

/**
 * The texted question "is the job done?" is off unless CLOSEOUT_ASKS=on: the
 * fixer closes the job themselves (their link, their account, an invoice),
 * and a visit nobody closed shows up in the admin's daily list.
 */
export function closeoutAsksAreOn() {
  return process.env.CLOSEOUT_ASKS?.trim().toLowerCase() === "on";
}

/** Review requests can be switched off with REVIEW_REQUESTS_AUTO=off. */
export function reviewRequestsAreAutomatic() {
  return process.env.REVIEW_REQUESTS_AUTO?.trim().toLowerCase() !== "off";
}

/**
 * The close-out row of the visit a request has now. A row left by an
 * earlier visit (another fixer, or one that fell through) does not count.
 */
function currentCloseout(
  row: JobCloseout | null | undefined,
  request: Request,
) {
  if (!row || row.proId !== request.proId) return null;
  if (request.status === "confirmed" && row.outcome) return null;
  return row;
}

export async function loadCloseout(request: Request) {
  const [row] = await db
    .select()
    .from(jobCloseouts)
    .where(eq(jobCloseouts.requestId, request.id))
    .limit(1);
  return currentCloseout(row, request);
}

const BLANK = {
  askedAt: null,
  askCount: 0,
  outcome: null,
  finalPrice: null,
  via: null,
  answeredAt: null,
  reviewAskedAt: null,
  customerReport: null,
  customerReportAt: null,
} satisfies Partial<JobCloseout>;

/** Writes the close-out row, starting it afresh when the visit changed. */
async function saveCloseout(
  request: Request,
  values: Partial<Omit<JobCloseout, "requestId" | "proId" | "createdAt">>,
) {
  const current = await loadCloseout(request);
  const set = {
    ...(current ? {} : BLANK),
    ...values,
    proId: request.proId,
  };
  const [row] = await db
    .insert(jobCloseouts)
    .values({ requestId: request.id, ...set })
    .onConflictDoUpdate({ target: jobCloseouts.requestId, set })
    .returning();
  return row;
}

/** When the visit was due to start: the job's time, else noon of the day. */
export function visitAtOf(
  request: Pick<Request, "preferredDate">,
  job: Pick<ProJob, "startsAt"> | null | undefined,
) {
  if (job?.startsAt) return job.startsAt.getTime();
  return isDayKey(request.preferredDate)
    ? vilniusToMs(request.preferredDate, "12:00")
    : null;
}

async function jobOf(requestId: string) {
  const [job] = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, requestId))
    .limit(1);
  return job ?? null;
}

/** The fixer's way in to this job: their offer link, else their account. */
async function fixerLink(request: Request, job: ProJob | null) {
  if (request.proId) {
    const [offer] = await db
      .select({ token: proOffers.token })
      .from(proOffers)
      .where(
        and(
          eq(proOffers.requestId, request.id),
          eq(proOffers.proId, request.proId),
        ),
      )
      .limit(1);
    if (offer) return offerUrl(offer.token);
  }
  return `${getAppUrl()}/paskyra${job ? `/darbai/${job.id}` : ""}`;
}

/**
 * Asks every booked fixer whose visit time has passed whether the job is
 * done: one text, and one reminder two days later. Run by the daily crons.
 */
export async function askDueCloseouts(now = Date.now()) {
  if (!closeoutAsksAreOn()) return [];
  const rows = await db
    .select({ request: requests, pro: pros })
    .from(requests)
    .innerJoin(pros, eq(pros.id, requests.proId))
    .where(and(eq(requests.status, "confirmed"), isNotNull(requests.proId)));
  const asked: { code: string; fixer: string; reminder: boolean }[] = [];
  for (const { request, pro } of rows) {
    if (isTestPro(pro)) continue;
    try {
      const job = await jobOf(request.id);
      const closeout = await loadCloseout(request);
      const due = closeoutAskDue(
        visitAtOf(request, job),
        {
          askedAt: closeout?.askedAt?.getTime() ?? null,
          askCount: closeout?.askCount ?? 0,
          answered: Boolean(closeout?.answeredAt),
        },
        now,
      );
      if (!due) continue;
      const sent = await notifyProCloseoutAsk(
        pro,
        request.publicCode,
        await fixerLink(request, job),
      );
      if (!sent) continue;
      const count = (closeout?.askCount ?? 0) + 1;
      await saveCloseout(request, { askedAt: new Date(now), askCount: count });
      trackRequest(request, "closeout_asked", { ask: count });
      asked.push({
        code: request.publicCode,
        fixer: pro.name,
        reminder: count > 1,
      });
    } catch (error) {
      console.error("askDueCloseouts failed for", request.publicCode, error);
    }
  }
  try {
    await notifyOpsCloseoutAsked(asked);
  } catch (error) {
    console.error("notifyOpsCloseoutAsked failed", error);
  }
  return asked;
}

async function reviewOf(requestId: string) {
  const [review] = await db
    .select()
    .from(reviews)
    .where(eq(reviews.requestId, requestId))
    .limit(1);
  return review ?? null;
}

/**
 * Asks the customer of a finished job for a review, once. Returns what went
 * out, or the reason nothing did.
 */
export async function sendReviewRequest(
  request: Request,
): Promise<
  { sent: true; email: boolean; sms: boolean } | { sent: false; reason: string }
> {
  if (request.status !== "done") {
    return { sent: false, reason: "The request is not closed as done." };
  }
  if (await reviewOf(request.id)) {
    return { sent: false, reason: "The customer already left a review." };
  }
  const closeout = await loadCloseout(request);
  if (closeout?.reviewAskedAt) {
    return { sent: false, reason: "The customer was already asked." };
  }
  const delivered = await notifyCustomerReviewRequest(request);
  if (!delivered.email && !delivered.sms) {
    return { sent: false, reason: "Neither the email nor the text went out." };
  }
  await saveCloseout(request, { reviewAskedAt: new Date() });
  trackRequest(request, "review_requested", delivered);
  refreshPages(request.id);
  return { sent: true, ...delivered };
}

/**
 * Closes a confirmed visit as done with the price the fixer was paid. The
 * job in the fixer's account is finished too, and the customer is asked for
 * a review (unless `askReview` is false or review requests are switched off).
 * Safe to call again: a second call only corrects the price.
 */
export async function closeOutDone(input: {
  request: Request;
  price: number | null;
  via: CloseoutVia;
  askReview?: boolean;
}) {
  const { request, via } = input;
  if (request.status === "cancelled") {
    throw new AdminError("A cancelled request cannot be closed as done.");
  }
  const again = request.status === "done";
  const now = new Date();
  const before = await loadCloseout(request);
  const price = input.price ?? before?.finalPrice ?? null;

  const [updated] = again
    ? [request]
    : await db
        .update(requests)
        .set({ status: "done", updatedAt: now })
        .where(eq(requests.id, request.id))
        .returning();
  const job = await jobOf(request.id);
  if (job && job.proId === request.proId) {
    await db
      .update(proJobs)
      .set({
        status: "done",
        price: price ?? job.price,
        doneAt: job.doneAt ?? now,
        updatedAt: now,
      })
      .where(eq(proJobs.id, job.id));
  }
  await saveCloseout(updated, {
    outcome: "done",
    finalPrice: price,
    via,
    answeredAt: before?.answeredAt ?? now,
  });

  let review: { email: boolean; sms: boolean } | "off" | "already" = "off";
  if (again && before?.outcome === "done") {
    review = "already";
  } else if (input.askReview ?? reviewRequestsAreAutomatic()) {
    try {
      const sent = await sendReviewRequest(updated);
      review = sent.sent
        ? { email: sent.email, sms: sent.sms }
        : sent.reason.includes("already")
          ? "already"
          : { email: false, sms: false };
    } catch (error) {
      console.error("sendReviewRequest failed", error);
      review = { email: false, sms: false };
    }
  }
  if (!again) {
    trackRequest(updated, "job_closed_out", {
      outcome: "done",
      via,
      has_price: price !== null,
      price,
    });
  }
  try {
    await notifyOpsJobDone(updated, { price, via, review });
  } catch (error) {
    console.error("notifyOpsJobDone failed", error);
  }
  refreshPages(request.id);
  return { request: updated, price, review };
}

/**
 * The fixer finished the job in their account: marked it done, issued an
 * invoice for it or marked the invoice paid. Closes the request it came
 * from, with that amount as the final price. Never throws.
 */
export async function closeOutFromDashboard(input: {
  proId: string;
  jobId: string;
  price: number | null;
  /** An invoice written ahead of the visit does not finish the job. */
  onlyAfterVisit?: boolean;
}) {
  try {
    const [row] = await db
      .select({ job: proJobs, request: requests })
      .from(proJobs)
      .innerJoin(requests, eq(requests.id, proJobs.requestId))
      .where(and(eq(proJobs.id, input.jobId), eq(proJobs.proId, input.proId)))
      .limit(1);
    if (!row || row.request.proId !== input.proId) return false;
    const { request, job } = row;
    if (request.status !== "confirmed" && request.status !== "done") {
      return false;
    }
    const visitAt = visitAtOf(request, job);
    if (input.onlyAfterVisit && (visitAt === null || Date.now() < visitAt)) {
      return false;
    }
    await closeOutDone({ request, price: input.price, via: "dashboard" });
    return true;
  } catch (error) {
    console.error("closeOutFromDashboard failed", error);
    return false;
  }
}

export type NotDoneReason = "fixer_no_show" | "customer_cancelled";

/**
 * Closes a confirmed visit that did not happen. When the fixer could not
 * come, the request goes back to the search; when the customer cancelled or
 * was not there, it is closed. The customer is never messaged from here.
 */
export async function closeOutNotDone(input: {
  request: Request;
  reason: NotDoneReason;
  via: CloseoutVia;
}) {
  const { request, reason, via } = input;
  if (request.status !== "confirmed") {
    throw new AdminError("Only a confirmed visit can be closed as not done.");
  }
  const fixer = request.meistrasName ?? "The fixer";
  // Written first: taking the visit back clears the fixer from the request.
  await saveCloseout(request, { outcome: reason, via, answeredAt: new Date() });
  if (reason === "fixer_no_show" && request.proId) {
    // Their yes no longer stands, so the customer is not offered them again.
    await db
      .update(proOffers)
      .set({ status: "declined", respondedAt: new Date() })
      .where(
        and(
          eq(proOffers.requestId, request.id),
          eq(proOffers.proId, request.proId),
        ),
      );
  }
  const result = await setRequestStatus({
    ref: request.id,
    status: reason === "fixer_no_show" ? "reviewing" : "cancelled",
    note:
      reason === "fixer_no_show"
        ? `${fixer} said they could not come (${via}).`
        : `${fixer} said the customer cancelled or was not there (${via}).`,
    notifyCustomer: false,
    // On their own link or account the fixer said it themselves.
    fixerWhoKnows: via === "admin" ? null : request.proId,
  });
  trackRequest(request, "job_closed_out", { outcome: reason, via });
  // The admin does not need to be told what they just did themselves.
  if (via !== "admin") {
    try {
      await notifyOpsJobNotDone(request, fixer, { kind: reason });
    } catch (error) {
      console.error("notifyOpsJobNotDone failed", error);
    }
  }
  refreshPages(request.id);
  return result.request;
}

/** Days ahead a fixer may move a visit to. */
const MOVE_MAX_DAYS = 60;

/**
 * "Not finished yet" or "moved to another day": the visit stays confirmed on
 * the new day and the fixer is asked again after it.
 */
export async function moveVisit(input: { request: Request; day: string }) {
  const { request, day } = input;
  const today = dayKey(Date.now());
  if (
    request.status !== "confirmed" ||
    !isDayKey(day) ||
    day < today ||
    day > addDays(today, MOVE_MAX_DAYS)
  ) {
    return null;
  }
  const updated = await setVisitTime(request, day, null);
  trackRequest(updated, "visit_moved_by_fixer", {});
  try {
    await notifyOpsJobNotDone(updated, request.meistrasName ?? "Meistras", {
      kind: "moved",
      day,
    });
  } catch (error) {
    console.error("notifyOpsJobNotDone failed", error);
  }
  refreshPages(request.id);
  return updated;
}

/**
 * Puts a confirmed visit on another day, at `time` or at the hour it had:
 * the customer's page, the fixer's calendar and the "is it done?" question
 * all follow.
 */
export async function setVisitTime(
  request: Request,
  day: string,
  time: string | null,
) {
  const job = await jobOf(request.id);
  const at =
    time ??
    arrivalTimeOf(request.arrivalWindow) ??
    (job?.startsAt ? timeValue(job.startsAt.getTime()) : null);
  const moved = { ...request, preferredDate: day };
  const [updated] = await db
    .update(requests)
    .set({
      preferredDate: day,
      arrivalWindow: visitWhen(moved, customerLocaleOf(request.locale), at),
      updatedAt: new Date(),
    })
    .where(eq(requests.id, request.id))
    .returning();
  if (job) {
    await db
      .update(proJobs)
      .set({
        startsAt: new Date(vilniusToMs(day, at ?? "12:00")),
        updatedAt: new Date(),
      })
      .where(eq(proJobs.id, job.id));
  }
  await syncRequestJob(updated);
  await saveCloseout(updated, { askedAt: null, askCount: 0 });
  return updated;
}

/**
 * A text from a booked fixer who was asked "is the job done?". Returns null
 * when the sender has no open question, so the text is handled as before.
 */
export async function handleCloseoutReply(sender: string, message: string) {
  const phone = normalizePhone(sender);
  if (!phone) return null;
  const rows = await db
    .select({ request: requests, pro: pros, closeout: jobCloseouts })
    .from(requests)
    .innerJoin(pros, eq(pros.id, requests.proId))
    .innerJoin(jobCloseouts, eq(jobCloseouts.requestId, requests.id))
    .where(and(eq(requests.status, "confirmed"), eq(pros.phone, phone)));
  const open = rows.filter((row) => {
    const closeout = currentCloseout(row.closeout, row.request);
    return closeout?.askedAt && !closeout.answeredAt;
  });
  if (open.length === 0) return null;
  const codes = open.map((row) => row.request.publicCode);
  const reply = readCloseoutReply(message);
  // With two jobs waiting, a bare "80" does not say which one it is for.
  if (reply.kind === "unknown" || open.length > 1) {
    return { handled: false as const, fixer: open[0].pro.name, codes };
  }
  const { request, pro } = open[0];
  if (reply.kind === "done") {
    await closeOutDone({ request, price: reply.price, via: "sms" });
    return {
      handled: true as const,
      fixer: pro.name,
      codes,
      outcome: "done" as const,
      price: reply.price,
    };
  }
  // "Ne" does not say why, so a person finds out; no more reminders.
  await saveCloseout(request, { askCount: MAX_ASKS });
  trackRequest(request, "closeout_sms_no", {});
  try {
    await notifyOpsJobNotDone(request, pro.name, { kind: "sms_no" });
  } catch (error) {
    console.error("notifyOpsJobNotDone failed", error);
  }
  return {
    handled: true as const,
    fixer: pro.name,
    codes,
    outcome: "not_done" as const,
    price: null,
  };
}

export type ReviewError = "notFound" | "notDone" | "exists" | "badRating";

/**
 * The customer's review from their status page. Only a request closed as
 * done can be reviewed, once; it is public straight away, whatever the stars.
 */
export async function submitReview(
  publicCode: string,
  input: { rating: unknown; text: unknown },
): Promise<{ ok: true } | { error: ReviewError }> {
  const [request] = await db
    .select()
    .from(requests)
    .where(eq(requests.publicCode, publicCode))
    .limit(1);
  if (!request) return { error: "notFound" };
  if (request.status !== "done") return { error: "notDone" };
  const rating = cleanRating(input.rating);
  if (rating === null) return { error: "badRating" };
  const review = {
    id: nanoid(12),
    requestId: request.id,
    proId: request.proId,
    rating,
    text: cleanReviewText(input.text),
    authorName: reviewAuthorName(request.name),
    category: request.category,
    locale: request.locale,
  };
  const [saved] = await db
    .insert(reviews)
    .values(review)
    .onConflictDoNothing()
    .returning();
  if (!saved) return { error: "exists" };
  trackRequest(request, "review_submitted", {
    rating,
    with_text: Boolean(review.text),
  });
  try {
    await notifyOpsReview(request, saved);
  } catch (error) {
    console.error("notifyOpsReview failed", error);
  }
  refreshPages(request.id);
  refreshReviews();
  return { ok: true };
}

/**
 * Whether the customer may report "the pro did not come / did not finish":
 * once the visit time has passed, or after the job was closed as done.
 */
export function customerCanReport(
  request: Request,
  visitAt: number | null,
  now: number,
) {
  if (request.status === "done") return true;
  return request.status === "confirmed" && visitAt !== null && now > visitAt;
}

/** The customer's report from their status page; ops are alerted at once. */
export async function reportProblem(
  publicCode: string,
  kind: unknown,
): Promise<{ ok: true } | { error: "notFound" }> {
  const [request] = await db
    .select()
    .from(requests)
    .where(eq(requests.publicCode, publicCode))
    .limit(1);
  if (!request || (kind !== "no_show" && kind !== "not_done")) {
    return { error: "notFound" };
  }
  const job = await jobOf(request.id);
  if (!customerCanReport(request, visitAtOf(request, job), Date.now())) {
    return { error: "notFound" };
  }
  const closeout = await loadCloseout(request);
  // One report per visit: a second tap changes nothing and alerts nobody.
  if (closeout?.customerReport) return { ok: true };
  await saveCloseout(request, {
    customerReport: kind,
    customerReportAt: new Date(),
  });
  trackRequest(request, "customer_reported_problem", { kind });
  try {
    await notifyOpsCustomerReport(request, kind);
  } catch (error) {
    console.error("notifyOpsCustomerReport failed", error);
  }
  refreshPages(request.id);
  return { ok: true };
}

/** What the customer's status page shows after the visit. */
export async function loadCustomerAftercare(
  request: Request,
  now = Date.now(),
) {
  if (request.status !== "confirmed" && request.status !== "done") {
    return {
      review: null,
      canReview: false,
      canReport: false,
      reported: false,
    };
  }
  const [review, closeout, job] = await Promise.all([
    reviewOf(request.id),
    loadCloseout(request),
    jobOf(request.id),
  ]);
  const reported = Boolean(closeout?.customerReport);
  return {
    review,
    canReview: request.status === "done" && !review,
    canReport:
      !review &&
      !reported &&
      customerCanReport(request, visitAtOf(request, job), now),
    reported,
  };
}

export type PublicReview = Pick<
  Review,
  "id" | "rating" | "text" | "authorName" | "category" | "createdAt"
>;

/**
 * Reviews for the public site, newest first, with the average over all of
 * them. Empty (never an error) when there are none or the table is missing,
 * as on a preview build that shares the production database.
 */
export async function loadPublicReviews(limit = 6): Promise<{
  reviews: PublicReview[];
  count: number;
  average: number | null;
}> {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        text: reviews.text,
        authorName: reviews.authorName,
        category: reviews.category,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .where(eq(reviews.hidden, false))
      .orderBy(desc(reviews.createdAt));
    const count = rows.length;
    return {
      // Reviews with words come first; a bare star count says little.
      reviews: [
        ...rows.filter((row) => row.text),
        ...rows.filter((row) => !row.text),
      ].slice(0, limit),
      count,
      average: count
        ? Math.round(
            (rows.reduce((sum, row) => sum + row.rating, 0) / count) * 10,
          ) / 10
        : null,
    };
  } catch (error) {
    console.error("loadPublicReviews failed", error);
    return { reviews: [], count: 0, average: null };
  }
}

/** The review a fixer's job got, shown in their account. */
export async function reviewForRequest(requestId: string) {
  const review = await reviewOf(requestId);
  return review && !review.hidden ? review : null;
}

/** Everything the admin sees about a request after the visit. */
export async function closeoutSummary(request: Request) {
  const [closeout, review, job] = await Promise.all([
    loadCloseout(request),
    reviewOf(request.id),
    jobOf(request.id),
  ]);
  return { closeout, review, visitAt: visitAtOf(request, job) };
}

/** Admin: close a request by hand, as the fixer would have. */
export async function adminCloseOut(input: {
  ref: string;
  outcome: "done" | NotDoneReason;
  finalPrice?: number | null;
  askReview?: boolean;
}) {
  const request = await findRequest(input.ref);
  if (input.outcome === "done") {
    if (request.status !== "confirmed" && request.status !== "done") {
      throw new AdminError("Only a confirmed visit can be closed as done.");
    }
    const result = await closeOutDone({
      request,
      price: input.finalPrice ?? null,
      via: "admin",
      // By hand the customer is messaged only when asked to.
      askReview: input.askReview === true,
    });
    return { request: result.request, review: result.review };
  }
  const updated = await closeOutNotDone({
    request,
    reason: input.outcome,
    via: "admin",
  });
  return { request: updated, review: "off" as const };
}

/** Admin: ask the customer of a finished job for a review. */
export async function adminSendReviewRequest(ref: string) {
  const result = await sendReviewRequest(await findRequest(ref));
  if (!result.sent) throw new AdminError(`Nothing was sent: ${result.reason}`);
  return result;
}

/** Admin: take a review off the public site, or put it back. */
export async function setReviewHidden(ref: string, hidden: boolean) {
  const request = await findRequest(ref);
  const [updated] = await db
    .update(reviews)
    .set({ hidden })
    .where(eq(reviews.requestId, request.id))
    .returning();
  if (!updated) throw new AdminError("This request has no review.");
  refreshPages(request.id);
  refreshReviews();
  return updated;
}

/** Admin: every review, newest first, with the request it belongs to. */
export async function listReviews() {
  return db
    .select({
      review: reviews,
      code: requests.publicCode,
      fixer: requests.meistrasName,
    })
    .from(reviews)
    .innerJoin(requests, eq(requests.id, reviews.requestId))
    .orderBy(desc(reviews.createdAt));
}
