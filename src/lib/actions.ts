"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { requests, type RequestStatus } from "@/db/schema";
import { createPublicCode, createRequestId } from "@/lib/codes";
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

const createSchema = z.object({
  category: z.string().min(1),
  problems: z.array(z.string()).min(1),
  description: z.string().max(2000).optional(),
  urgency: z.enum(["skubu", "siandien", "planuojama"]),
  address: z.string().min(3).max(300),
  preferredDate: z.string().optional(),
  preferredTimeWindow: z.string().optional(),
  name: z.string().min(2).max(120),
  phone: z.string().min(6).max(40),
  email: z.string().email(),
  note: z.string().max(1000).optional(),
});

export type CreateRequestInput = z.infer<typeof createSchema>;

export async function createRequestAction(input: CreateRequestInput) {
  const data = createSchema.parse(input);

  const needsDescription =
    data.category === "nezinau" || data.problems.includes("nezinau");
  if (needsDescription && !data.description?.trim()) {
    return { error: "Prašome aprašyti problemą." };
  }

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
  redirect(`/uzklausa/${publicCode}`);
}

export async function cancelRequestAction(formData: FormData) {
  const publicCode = String(formData.get("publicCode") ?? "");
  const reason = String(formData.get("reason") ?? "");

  const [existing] = await db
    .select()
    .from(requests)
    .where(eq(requests.publicCode, publicCode))
    .limit(1);

  if (!existing) return { error: "Užklausa nerasta." };
  if (existing.status === "cancelled" || existing.status === "done") {
    return { error: "Šios užklausos atšaukti negalima." };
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
  revalidatePath(`/uzklausa/${publicCode}`);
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
  revalidatePath(`/uzklausa/${updated.publicCode}`);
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
  revalidatePath(`/uzklausa/${updated.publicCode}`);
}
