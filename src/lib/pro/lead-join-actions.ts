"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { notifyProSignup } from "@/lib/notifications";
import {
  canUseDashboard,
  offerCanSignIn,
  PRO_LOGIN_PATH,
  startProSession,
} from "@/lib/pro/auth";
import {
  joinLead,
  loadLeadByKey,
  proOfLead,
} from "@/lib/pro/lead-invites";
import { stopLead } from "@/lib/pro/lead-offers";
import { trackLead, trackPro } from "@/lib/server-analytics";

/** The invited fixer's answer on /k/[key]; the texted link is the key. */
export async function answerInviteAction(formData: FormData) {
  const key = String(formData.get("key") ?? "");
  const lead = await loadLeadByKey(key);
  if (!lead) redirect("/meistrams");

  if (formData.get("answer") === "stop") {
    if (lead.status === "new") {
      await stopLead(lead.id);
      trackLead(lead.id, "invite_answered", { answer: "stop" });
    }
    revalidatePath(`/k/${key}`);
    redirect(`/k/${key}`);
  }

  const { pro, created } = await joinLead(lead, {
    name: String(formData.get("name") ?? ""),
    trades: formData.getAll("trades").map(String),
  });
  if (created) {
    trackLead(lead.id, "invite_answered", { answer: "joined" });
    try {
      await notifyProSignup(pro, "new");
    } catch (error) {
      // The fixer is saved; a Telegram hiccup must not fail the join.
      console.error("notifyProSignup failed", error);
    }
  }
  revalidatePath(`/k/${key}`);
  redirect(`/k/${key}`);
}

/**
 * Opens the dashboard signed in, for a fixer who has just joined from their
 * link. Like a job offer link, it only signs in while the join is fresh.
 */
export async function openDashboardFromInviteAction(formData: FormData) {
  const lead = await loadLeadByKey(String(formData.get("key") ?? ""));
  const pro = lead?.status === "joined" ? await proOfLead(lead) : null;
  if (!pro || !canUseDashboard(pro) || !offerCanSignIn(pro.createdAt)) {
    redirect(PRO_LOGIN_PATH);
  }
  await startProSession(pro.id);
  trackPro(pro, "pro_logged_in", { via: "invite_link" });
  redirect("/paskyra");
}
