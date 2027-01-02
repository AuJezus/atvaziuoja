"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { proJobs, proOffers } from "@/db/schema";
import { notifyOpsOfferAnswer } from "@/lib/notifications";
import {
  canUseDashboard,
  getCurrentPro,
  offerCanSignIn,
  PRO_LOGIN_PATH,
  startProSession,
} from "@/lib/pro/auth";
import { isClosed } from "@/lib/admin-rules";
import { autoOfferToCustomer } from "@/lib/pro/customer-offers";
import {
  cleanArrivalTime,
  customerLocaleOf,
  visitWhen,
} from "@/lib/pro/customer-offer-texts";
import { trackPro } from "@/lib/server-analytics";
import {
  closeOutDone,
  closeOutNotDone,
  moveVisit,
} from "@/lib/closeout/service";
import { cleanFinalPrice } from "@/lib/closeout/texts";
import { proposeVisitChange } from "@/lib/pro/visit-changes";
import {
  cleanQuote,
  loadOfferByToken,
  requestIsOpenForOffers,
} from "@/lib/pro/offers";

/** The fixer's yes or no on /p/[token]; the emailed link is the key. */
export async function answerOfferAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const answer = formData.get("answer");
  const row = /^[\w-]{20,40}$/.test(token)
    ? await loadOfferByToken(token)
    : null;
  if (!row) redirect("/");

  const status = answer === "accepted" || answer === "declined" ? answer : null;
  // A yes may follow a no (changed mind) while the job is still free.
  const open = requestIsOpenForOffers(row.request);
  const quote =
    status === "accepted" ? cleanQuote(formData.get("quote")) : null;
  // The hour the fixer picked, worded for the customer in their language.
  const arrive =
    status === "accepted" ? cleanArrivalTime(formData.get("arrive")) : null;
  const visitWindow = arrive
    ? visitWhen(row.request, customerLocaleOf(row.request.locale), arrive)
    : null;
  const changed = status && status !== row.offer.status && open;
  // An accepted fixer may still add or correct their price or arrival time.
  const newQuote = quote !== null && quote !== row.offer.quote;
  // The customer asked for another time: any hour picked now is the answer.
  const retime = row.offer.customerAnswer === "retime";
  const newTime =
    visitWindow !== null && (retime || visitWindow !== row.offer.visitWindow);
  const requoted =
    !changed &&
    open &&
    status === "accepted" &&
    row.offer.status === "accepted" &&
    (retime ? newTime : !row.offer.customerAnswer && (newQuote || newTime));
  if (requoted) {
    await db
      .update(proOffers)
      .set({
        ...(newQuote ? { quote } : {}),
        ...(newTime ? { visitWindow } : {}),
        // Back to an offer the customer can answer, announced like a new one.
        ...(retime
          ? {
              customerAnswer: null,
              customerAnsweredAt: null,
              customerSentAt: null,
            }
          : {}),
      })
      .where(eq(proOffers.id, row.offer.id));
    try {
      await notifyOpsOfferAnswer(
        row.pro,
        row.request,
        true,
        quote ?? row.offer.quote,
      );
    } catch (error) {
      console.error("notifyOpsOfferAnswer failed", error);
    }
    await autoOfferToCustomer(row.request.id, row.pro.id, {
      priceChanged: true,
    });
    revalidatePath(`/admin/${row.request.id}`);
  }
  if (changed) {
    await db
      .update(proOffers)
      .set({
        status,
        respondedAt: new Date(),
        ...(status === "accepted" ? { quote, visitWindow } : {}),
      })
      .where(and(eq(proOffers.id, row.offer.id)));
    trackPro(row.pro, "offer_answered", {
      kind: "pro",
      answer: status,
      gave_price: quote !== null,
      request_id: row.request.id,
      category: row.request.category,
      minutes_to_answer: Math.round(
        (Date.now() - row.offer.createdAt.getTime()) / 60_000,
      ),
    });
    try {
      await notifyOpsOfferAnswer(
        row.pro,
        row.request,
        status === "accepted",
        quote,
      );
    } catch (error) {
      console.error("notifyOpsOfferAnswer failed", error);
    }
    if (status === "accepted") {
      await autoOfferToCustomer(row.request.id, row.pro.id);
    }
    revalidatePath("/paskyra", "layout");
    revalidatePath(`/admin/${row.request.id}`);
  }
  redirect(`/p/${token}`);
}

/**
 * "Open dashboard" on the offer page. The emailed offer link proves the fixer
 * the same way an emailed login link does, so a fresh one signs them in.
 * An old link falls back to the normal login page.
 */
export async function openDashboardFromOfferAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const row = /^[\w-]{20,40}$/.test(token)
    ? await loadOfferByToken(token)
    : null;
  if (!row) redirect(PRO_LOGIN_PATH);

  // The fixer booked on this job keeps the link as their way in until the
  // job is closed, however old the offer is.
  const mine =
    row.request.proId === row.pro.id && !isClosed(row.request.status);
  const current = await getCurrentPro();
  if (current?.id !== row.pro.id) {
    if (
      !canUseDashboard(row.pro) ||
      !(mine || offerCanSignIn(row.offer.createdAt))
    ) {
      redirect(PRO_LOGIN_PATH);
    }
    await startProSession(row.pro.id);
    trackPro(row.pro, "pro_logged_in", { via: "offer_link" });
  }
  if (mine) {
    const [job] = await db
      .select({ id: proJobs.id })
      .from(proJobs)
      .where(
        and(
          eq(proJobs.requestId, row.request.id),
          eq(proJobs.proId, row.pro.id),
        ),
      )
      .limit(1);
    if (job) redirect(`/paskyra/darbai/${job.id}`);
  }
  redirect("/paskyra");
}

/**
 * After the visit, on the booked fixer's own link: the job is done (with
 * what they were paid), moved to another day, or did not happen.
 */
export async function closeOutFromOfferAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const row = /^[\w-]{20,40}$/.test(token)
    ? await loadOfferByToken(token)
    : null;
  if (!row) redirect("/");
  const back = `/p/${token}`;
  const { request, pro } = row;
  // Only the fixer booked on a visit that is still open can close it.
  if (request.proId !== pro.id || request.status !== "confirmed") {
    redirect(back);
  }
  const outcome = formData.get("outcome");
  if (outcome === "done") {
    const typed = String(formData.get("price") ?? "").trim();
    const price = typed ? cleanFinalPrice(typed) : null;
    if (typed && price === null) redirect(`${back}?klaida=kaina#uzbaigti`);
    await closeOutDone({ request, price, via: "link" });
    trackPro(pro, "pro_job_completed", {
      from_request: true,
      has_price: price !== null,
      via: "offer_link",
    });
  } else if (outcome === "moved") {
    const moved = await moveVisit({
      request,
      day: String(formData.get("day") ?? ""),
    });
    if (!moved) redirect(`${back}?klaida=diena#uzbaigti`);
  } else if (outcome === "customer_cancelled" || outcome === "fixer_no_show") {
    await closeOutNotDone({ request, reason: outcome, via: "link" });
  }
  redirect(back);
}

/**
 * Before the visit, on the booked fixer's own link: "I cannot come then,
 * here is another time". The customer is asked to agree.
 */
export async function proposeVisitChangeFromOfferAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const row = /^[\w-]{20,40}$/.test(token)
    ? await loadOfferByToken(token)
    : null;
  if (!row) redirect("/");
  const back = `/p/${token}`;
  const result = await proposeVisitChange({
    request: row.request,
    pro: row.pro,
    day: String(formData.get("day") ?? ""),
    time: formData.get("time"),
  });
  if ("error" in result) {
    redirect(
      result.error === "notYours" ? back : `${back}?klaida=laikas#laikas`,
    );
  }
  redirect(`${back}#laikas`);
}
