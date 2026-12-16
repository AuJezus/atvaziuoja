"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { proOffers } from "@/db/schema";
import { notifyOpsOfferAnswer } from "@/lib/notifications";
import { trackPro } from "@/lib/server-analytics";
import { loadOfferByToken, requestIsOpenForOffers } from "@/lib/pro/offers";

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
  const changed =
    status &&
    status !== row.offer.status &&
    requestIsOpenForOffers(row.request);
  if (changed) {
    await db
      .update(proOffers)
      .set({ status, respondedAt: new Date() })
      .where(and(eq(proOffers.id, row.offer.id)));
    trackPro(row.pro, "offer_answered", {
      kind: "pro",
      answer: status,
      request_id: row.request.id,
      category: row.request.category,
      minutes_to_answer: Math.round(
        (Date.now() - row.offer.createdAt.getTime()) / 60_000,
      ),
    });
    try {
      await notifyOpsOfferAnswer(row.pro, row.request, status === "accepted");
    } catch (error) {
      console.error("notifyOpsOfferAnswer failed", error);
    }
    revalidatePath("/darbastalis", "layout");
    revalidatePath(`/admin/${row.request.id}`);
  }
  redirect(`/p/${token}`);
}
