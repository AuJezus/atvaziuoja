"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { localePath } from "@/lib/seo";
import { db } from "@/db";
import { requests, type RequestStatus } from "@/db/schema";
import { createPublicCode, createRequestId } from "@/lib/codes";
import {
  createRequestSchema,
  type CreateRequestInput,
} from "@/lib/request-schema";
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

function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" && routing.locales.includes(value as Locale)
  );
}

export async function createRequestAction(
  input: CreateRequestInput,
  locale?: string,
) {
  const parsed = createRequestSchema.safeParse(input);
  if (!parsed.success) {
    // Error message keys from the schema; translated by the wizard.
    return {
      error: parsed.error.issues[0]?.message ?? "checkForm",
    };
  }

  const data = parsed.data;
  const id = createRequestId();
  const publicCode = createPublicCode();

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
      city: "Vilnius",
      preferredDate: data.preferredDate || null,
      preferredTimeWindow: data.preferredTimeWindow || null,
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: data.email.trim().toLowerCase(),
      note: data.note?.trim() || null,
      status: "new",
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning();

  await notifyRequestCreated(row);
  redirect(
    localePath(
      isLocale(locale) ? locale : routing.defaultLocale,
      `/uzklausa/${publicCode}`,
    ),
  );
}

export async function cancelRequestAction(formData: FormData) {
  const publicCode = String(formData.get("publicCode") ?? "");
  const reason = String(formData.get("reason") ?? "");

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
  for (const locale of routing.locales) {
    revalidatePath(localePath(locale, `/uzklausa/${publicCode}`));
  }
  return { ok: true };
}

export async function adminLoginAction(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (!checkAdminPassword(password)) {
    return { error: "Neteisingas slaptažodis." };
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
          ? String(formData.get("cancelReason") ?? "Atšaukta administratoriaus")
          : existing.cancelReason,
    })
    .where(eq(requests.id, id))
    .returning();

  if (status === "cancelled" && existing.status !== "cancelled") {
    await notifyCancelled(updated, "admin");
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/${id}`);
  for (const locale of routing.locales) {
    revalidatePath(localePath(locale, `/uzklausa/${updated.publicCode}`));
  }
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
  for (const locale of routing.locales) {
    revalidatePath(localePath(locale, `/uzklausa/${updated.publicCode}`));
  }
}
