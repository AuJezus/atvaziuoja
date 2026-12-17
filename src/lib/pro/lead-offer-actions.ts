"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { notifyOpsOfferAnswer } from "@/lib/notifications";
import { autoOfferToCustomer } from "@/lib/pro/customer-offers";
import {
  cleanArrivalTime,
  customerLocaleOf,
  visitWhen,
} from "@/lib/pro/customer-offer-texts";
import { trackLead } from "@/lib/server-analytics";
import {
  acceptLeadOffer,
  declineLeadOffer,
  loadLeadOfferByToken,
  stopLead,
} from "@/lib/pro/lead-offers";
import { cleanQuote, requestIsOpenForOffers } from "@/lib/pro/offers";

/** An unsigned fixer's answer on /p/[token]; the texted link is the key. */
export async function answerLeadOfferAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const answer = formData.get("answer");
  const row = /^[\w-]{10,40}$/.test(token)
    ? await loadLeadOfferByToken(token)
    : null;
  if (!row) redirect("/");

  const answered = (kind: "accepted" | "declined" | "stop") =>
    trackLead(row.lead.id, "offer_answered", {
      kind: "lead",
      answer: kind,
      request_id: row.request.id,
      category: row.request.category,
      minutes_to_answer: Math.round(
        (Date.now() - row.offer.createdAt.getTime()) / 60_000,
      ),
    });

  if (answer === "stop") {
    await stopLead(row.lead.id);
    answered("stop");
    redirect(`/p/${token}`);
  }

  if (answer === "accepted" && requestIsOpenForOffers(row.request)) {
    const quote = cleanQuote(formData.get("quote"));
    const arrive = cleanArrivalTime(formData.get("arrive"), row.request);
    const { pro, token: proToken } = await acceptLeadOffer(
      row,
      quote,
      arrive
        ? visitWhen(row.request, customerLocaleOf(row.request.locale), arrive)
        : null,
    );
    answered("accepted");
    try {
      await notifyOpsOfferAnswer(pro, row.request, true, quote);
    } catch (error) {
      console.error("notifyOpsOfferAnswer failed", error);
    }
    await autoOfferToCustomer(row.request.id, pro.id);
    revalidatePath(`/admin/${row.request.id}`);
    // From here on they are a signed-up fixer with an accepted offer.
    redirect(`/p/${proToken}`);
  }

  if (answer === "declined" && row.offer.status === "sent") {
    await declineLeadOffer(row.offer.id, row.lead.id);
    answered("declined");
  }
  redirect(`/p/${token}`);
}
