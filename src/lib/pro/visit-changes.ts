import { and, desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { nanoid } from "nanoid";
import { db } from "@/db";
import {
  pros,
  requests,
  visitChanges,
  type Pro,
  type Request,
  type VisitChange,
} from "@/db/schema";
import { setVisitTime } from "@/lib/closeout/service";
import {
  notifyCustomerVisitChange,
  notifyOpsVisitChange,
  notifyProVisitChangeAnswer,
} from "@/lib/notifications";
import {
  arrivalTimeOf,
  cleanArrivalTime,
  customerLocaleOf,
} from "@/lib/pro/customer-offer-texts";
import { addDays, dayKey, isDayKey, timeValue } from "@/lib/pro/time";
import { visitChangeWhen } from "@/lib/pro/visit-change-texts";
import { trackRequest } from "@/lib/server-analytics";

/**
 * A booked fixer who cannot come at the agreed time proposes another one.
 * Nothing moves until the customer agrees on their status page; a refusal
 * leaves the visit where it was and tells the team.
 */

/** Days ahead a fixer may propose. */
const CHANGE_MAX_DAYS = 60;

function refreshPages(requestId: string) {
  try {
    revalidatePath("/[locale]/uzklausa/[code]", "page");
    revalidatePath(`/admin/${requestId}`);
    revalidatePath("/paskyra", "layout");
    revalidatePath("/p/[token]", "page");
  } catch {
    // Outside a request (a script, a test) there is nothing to refresh.
  }
}

/** The proposal the customer has not answered yet, if any. */
export async function pendingVisitChange(request: Pick<Request, "id">) {
  const [row] = await db
    .select()
    .from(visitChanges)
    .where(
      and(
        eq(visitChanges.requestId, request.id),
        eq(visitChanges.status, "asked"),
      ),
    )
    .orderBy(desc(visitChanges.createdAt))
    .limit(1);
  return row ?? null;
}

/** The open proposal as the customer's status page shows it. */
export async function loadCustomerVisitChange(request: Request) {
  if (request.status !== "confirmed") return null;
  const change = await pendingVisitChange(request);
  if (!change || change.proId !== request.proId) return null;
  return {
    id: change.id,
    when: visitChangeWhen(
      change.day,
      change.time,
      customerLocaleOf(request.locale),
    ),
  };
}

export type ProposeError = "notYours" | "badTime" | "sameTime";

/**
 * The fixer's new day and hour for a visit that is booked with them. The
 * customer is asked by SMS and email; an earlier unanswered proposal is
 * replaced.
 */
export async function proposeVisitChange(input: {
  request: Request;
  pro: Pro;
  day: string;
  time: unknown;
}): Promise<{ ok: true; change: VisitChange } | { error: ProposeError }> {
  const { request, pro, day } = input;
  if (request.status !== "confirmed" || request.proId !== pro.id) {
    return { error: "notYours" };
  }
  const time = cleanArrivalTime(input.time);
  const now = Date.now();
  const today = dayKey(now);
  if (
    !time ||
    !isDayKey(day) ||
    day < today ||
    day > addDays(today, CHANGE_MAX_DAYS) ||
    (day === today && time <= timeValue(now))
  ) {
    return { error: "badTime" };
  }
  if (
    day === request.preferredDate &&
    time === arrivalTimeOf(request.arrivalWindow)
  ) {
    return { error: "sameTime" };
  }

  await db
    .update(visitChanges)
    .set({ status: "replaced", answeredAt: new Date() })
    .where(
      and(
        eq(visitChanges.requestId, request.id),
        eq(visitChanges.status, "asked"),
      ),
    );
  const [change] = await db
    .insert(visitChanges)
    .values({ id: nanoid(12), requestId: request.id, proId: pro.id, day, time })
    .returning();

  let told = { email: false, sms: false };
  try {
    told = await notifyCustomerVisitChange(request, {
      who: pro.name,
      when: visitChangeWhen(day, time, customerLocaleOf(request.locale)),
      was: request.arrivalWindow,
    });
  } catch (error) {
    console.error("notifyCustomerVisitChange failed", error);
  }
  trackRequest(request, "visit_change_asked", told);
  try {
    await notifyOpsVisitChange(request, pro.name, {
      kind: "asked",
      when: visitChangeWhen(day, time, "lt"),
      told,
    });
  } catch (error) {
    console.error("notifyOpsVisitChange failed", error);
  }
  refreshPages(request.id);
  return { ok: true, change };
}

export type VisitChangeAnswerError = "notFound" | "offerGone" | "saveFailed";

/**
 * The customer's answer from their status page. Yes moves the visit and the
 * fixer's calendar; no keeps the agreed time. The fixer is texted either way.
 */
export async function answerVisitChange(
  publicCode: string,
  changeId: string,
  agreed: boolean,
): Promise<{ ok: true } | { error: VisitChangeAnswerError }> {
  const [row] = await db
    .select({ change: visitChanges, request: requests, pro: pros })
    .from(visitChanges)
    .innerJoin(requests, eq(requests.id, visitChanges.requestId))
    .innerJoin(pros, eq(pros.id, visitChanges.proId))
    .where(
      and(eq(visitChanges.id, changeId), eq(requests.publicCode, publicCode)),
    )
    .limit(1);
  if (!row) return { error: "notFound" };
  const { change, request, pro } = row;
  if (
    change.status !== "asked" ||
    request.status !== "confirmed" ||
    request.proId !== pro.id
  ) {
    return { error: "offerGone" };
  }

  // Only one answer counts, even when the button is tapped twice.
  const [answered] = await db
    .update(visitChanges)
    .set({ status: agreed ? "agreed" : "refused", answeredAt: new Date() })
    .where(
      and(eq(visitChanges.id, change.id), eq(visitChanges.status, "asked")),
    )
    .returning();
  if (!answered) return { error: "offerGone" };

  let current = request;
  if (agreed) {
    try {
      current = await setVisitTime(request, change.day, change.time);
    } catch (error) {
      console.error("answerVisitChange: setVisitTime failed", error);
      await db
        .update(visitChanges)
        .set({ status: "asked", answeredAt: null })
        .where(eq(visitChanges.id, change.id));
      return { error: "saveFailed" };
    }
  }
  const proposed = visitChangeWhen(change.day, change.time, "lt");
  const holds = agreed
    ? proposed
    : isDayKey(request.preferredDate) && arrivalTimeOf(request.arrivalWindow)
      ? visitChangeWhen(
          request.preferredDate,
          arrivalTimeOf(request.arrivalWindow)!,
          "lt",
        )
      : null;
  try {
    await notifyProVisitChangeAnswer(pro, agreed, request.publicCode, holds);
  } catch (error) {
    console.error("notifyProVisitChangeAnswer failed", error);
  }
  trackRequest(current, "visit_change_answered", { agreed });
  try {
    await notifyOpsVisitChange(request, pro.name, {
      kind: agreed ? "agreed" : "refused",
      when: proposed,
    });
  } catch (error) {
    console.error("notifyOpsVisitChange failed", error);
  }
  refreshPages(request.id);
  return { ok: true };
}
