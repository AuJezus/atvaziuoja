"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { notifyOpsOfferAnswer } from "@/lib/notifications";
import {
  acceptLeadOffer,
  declineLeadOffer,
  loadLeadOfferByToken,
  stopLead,
} from "@/lib/pro/lead-offers";
import { requestIsOpenForOffers } from "@/lib/pro/offers";

/** An unsigned fixer's answer on /p/[token]; the texted link is the key. */
export async function answerLeadOfferAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const answer = formData.get("answer");
  const row = /^[\w-]{10,40}$/.test(token)
    ? await loadLeadOfferByToken(token)
    : null;
  if (!row) redirect("/");

  if (answer === "stop") {
    await stopLead(row.lead.id);
    redirect(`/p/${token}`);
  }

  if (answer === "accepted" && requestIsOpenForOffers(row.request)) {
    const { pro, token: proToken } = await acceptLeadOffer(row);
    try {
      await notifyOpsOfferAnswer(pro, row.request, true);
    } catch (error) {
      console.error("notifyOpsOfferAnswer failed", error);
    }
    revalidatePath(`/admin/${row.request.id}`);
    // From here on they are a signed-up fixer with an accepted offer.
    redirect(`/p/${proToken}`);
  }

  if (answer === "declined" && row.offer.status === "sent") {
    await declineLeadOffer(row.offer.id, row.lead.id);
  }
  redirect(`/p/${token}`);
}
