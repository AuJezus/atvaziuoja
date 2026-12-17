import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { proClients, proJobs, type Request } from "@/db/schema";
import { getCategory, getProblemLabels, timeWindows } from "@/config/catalog";
import {
  arrivalTimeOf,
  customerLocaleOf,
  visitWhen,
} from "@/lib/pro/customer-offer-texts";
import { isDayKey, isTimeValue, vilniusToMs } from "@/lib/pro/time";

function jobTitle(request: Request) {
  const problems = getProblemLabels(request.category, request.problems);
  if (problems.length) return problems.slice(0, 2).join(", ");
  return getCategory(request.category)?.label ?? "Atvažiuoja užsakymas";
}

function jobStart(request: Request) {
  if (!isDayKey(request.preferredDate)) return null;
  // The agreed arrival hour when there is one. Otherwise the start of the
  // wished part of the day, so the visit is on the calendar that day and the
  // fixer moves it once the time is agreed.
  const window = timeWindows.find(
    (entry) => entry.id === request.preferredTimeWindow,
  );
  const time =
    arrivalTimeOf(request.arrivalWindow) ??
    (isTimeValue(request.timeFrom)
      ? request.timeFrom
      : isTimeValue(window?.from)
        ? window.from
        : null);
  return time ? new Date(vilniusToMs(request.preferredDate, time)) : null;
}

/**
 * The arrival window is written for the customer, in their language. When it
 * is the time taken from their wish or the hour the fixer picked, the fixer
 * reads it in Lithuanian.
 */
export function fixerVisitTime(request: Request) {
  const locale = customerLocaleOf(request.locale);
  const at = arrivalTimeOf(request.arrivalWindow);
  if (request.arrivalWindow === visitWhen(request, locale, at)) {
    return visitWhen(request, "lt", at);
  }
  return request.arrivalWindow === visitWhen(request, locale)
    ? visitWhen(request, "lt")
    : request.arrivalWindow;
}

function jobNote(request: Request) {
  return (
    [
      request.aiSummaryLt || request.description,
      request.arrivalWindow && `Sutartas laikas: ${fixerVisitTime(request)}`,
      request.entranceCode && `Laiptinės kodas: ${request.entranceCode}`,
      request.entryInstructions,
    ]
      .filter(Boolean)
      .join("\n") || null
  );
}

/**
 * Mirror an Atvažiuoja request into the assigned pro's calendar. Called
 * whenever the request's pro or status changes; safe to call repeatedly.
 */
export async function syncRequestJob(request: Request) {
  const [existing] = await db
    .select()
    .from(proJobs)
    .where(eq(proJobs.requestId, request.id))
    .limit(1);

  if (!request.proId) {
    // The visit was unassigned: free the slot but keep the history row.
    if (existing && existing.status === "scheduled") {
      await db
        .update(proJobs)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(eq(proJobs.id, existing.id));
    }
    return;
  }

  const [knownClient] = await db
    .select()
    .from(proClients)
    .where(
      and(
        eq(proClients.proId, request.proId),
        eq(proClients.phone, request.phone),
      ),
    )
    .limit(1);
  const clientId = knownClient?.id ?? nanoid(12);
  if (!knownClient) {
    await db.insert(proClients).values({
      id: clientId,
      proId: request.proId,
      name: request.name,
      phone: request.phone,
      email: request.email,
      address: request.address,
    });
  }

  const cancelled = request.status === "cancelled";
  if (!existing) {
    if (cancelled) return;
    const price = request.estimatedPriceFrom ?? request.aiPriceFrom ?? null;
    await db.insert(proJobs).values({
      id: nanoid(12),
      proId: request.proId,
      clientId,
      requestId: request.id,
      title: jobTitle(request),
      note: jobNote(request),
      address: request.address,
      startsAt: jobStart(request),
      price,
    });
    return;
  }

  const movedToOtherPro = existing.proId !== request.proId;
  await db
    .update(proJobs)
    .set({
      proId: request.proId,
      clientId,
      note: jobNote(request),
      address: request.address,
      // A finished job stays finished; otherwise follow the request.
      status:
        existing.status === "done" && !movedToOtherPro
          ? "done"
          : cancelled
            ? "cancelled"
            : "scheduled",
      updatedAt: new Date(),
    })
    .where(eq(proJobs.id, existing.id));
}
