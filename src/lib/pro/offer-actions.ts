"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { proOffers } from "@/db/schema";
import { notifyOpsOfferAnswer } from "@/lib/notifications";
import {
  canUseDashboard,
  getCurrentPro,
  offerCanSignIn,
  PRO_LOGIN_PATH,
  startProSession,
} from "@/lib/pro/auth";
import { trackPro } from "@/lib/server-analytics";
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
  const changed = status && status !== row.offer.status && open;
  // An accepted fixer may still add or correct their price.
  const requoted =
    !changed &&
    open &&
    status === "accepted" &&
    row.offer.status === "accepted" &&
    quote !== null &&
    quote !== row.offer.quote;
  if (requoted) {
    await db
      .update(proOffers)
      .set({ quote })
      .where(eq(proOffers.id, row.offer.id));
    try {
      await notifyOpsOfferAnswer(row.pro, row.request, true, quote);
    } catch (error) {
      console.error("notifyOpsOfferAnswer failed", error);
    }
    revalidatePath(`/admin/${row.request.id}`);
  }
  if (changed) {
    await db
      .update(proOffers)
      .set({
        status,
        respondedAt: new Date(),
        ...(status === "accepted" ? { quote } : {}),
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

  const current = await getCurrentPro();
  if (current?.id !== row.pro.id) {
    if (!canUseDashboard(row.pro) || !offerCanSignIn(row.offer.createdAt)) {
      redirect(PRO_LOGIN_PATH);
    }
    await startProSession(row.pro.id);
    trackPro(row.pro, "pro_logged_in", { via: "offer_link" });
  }
  redirect("/paskyra");
}
