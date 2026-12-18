import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { proOffers, pros, type Pro, type Request } from "@/db/schema";
import { getCategory, getProblemLabels } from "@/config/catalog";
import { isTestPro } from "@/lib/admin-rules";
import {
  notifyOpsFixersReleased,
  notifyProReleased,
} from "@/lib/notifications";
import type { ReleaseReason } from "@/lib/pro/customer-offer-texts";
import { fixerVisitTime } from "@/lib/pro/request-job";
import { sentTextsByGatewayId } from "@/lib/sms-history";

/**
 * Fixers who said yes to a job and are not getting it are told so by text,
 * once each: the customer booked someone else, said no to their offer, or
 * the request was cancelled. Without it they keep the time free for nothing.
 */

/** The kind of work as the fixer knows it from the offer. */
function jobName(request: Request) {
  const trade = getCategory(request.category)?.label ?? request.category;
  return {
    name: getProblemLabels(request.category, request.problems)[0] ?? trade,
    trade,
  };
}

/** One text per fixer and request, whatever happens to the request later. */
function releaseId(requestId: string, proId: string) {
  return `rel-${requestId}-${proId}`.slice(0, 60);
}

async function tell(
  pro: Pro,
  request: Request,
  reason: ReleaseReason,
  when: string | null = null,
) {
  if (isTestPro(pro) || !pro.phone) return false;
  const id = releaseId(request.id, pro.id);
  try {
    if ((await sentTextsByGatewayId([id])).length > 0) return false;
    return await notifyProReleased(pro, reason, jobName(request), when, id);
  } catch (error) {
    console.error("notifyProReleased failed", error);
    return false;
  }
}

async function tellOps(request: Request, reason: ReleaseReason, told: Pro[]) {
  if (told.length === 0) return;
  try {
    await notifyOpsFixersReleased(
      request,
      reason,
      told.map((pro) => pro.name),
    );
  } catch (error) {
    console.error("notifyOpsFixersReleased failed", error);
  }
}

/** Fixers whose yes on this request still stands. */
async function waitingFixers(requestId: string) {
  return db
    .select({ offer: proOffers, pro: pros })
    .from(proOffers)
    .innerJoin(pros, eq(pros.id, proOffers.proId))
    .where(
      and(eq(proOffers.requestId, requestId), eq(proOffers.status, "accepted")),
    );
}

/**
 * A visit was booked: every other fixer who said yes hears the customer
 * chose someone else. Never throws.
 */
export async function releaseOtherFixers(request: Request) {
  try {
    const told: Pro[] = [];
    for (const { pro } of await waitingFixers(request.id)) {
      if (pro.id === request.proId) continue;
      if (await tell(pro, request, "taken")) told.push(pro);
    }
    await tellOps(request, "taken", told);
    return told.length;
  } catch (error) {
    console.error("releaseOtherFixers failed", error);
    return 0;
  }
}

/** The customer said no to this one fixer's offer. Never throws. */
export async function releaseDeclinedFixer(request: Request, pro: Pro) {
  const told = await tell(pro, request, "declined");
  await tellOps(request, "declined", told ? [pro] : []);
  return told;
}

/**
 * The request was cancelled: the booked fixer hears the visit is off, and
 * every other fixer who said yes that the job is gone. `before` is the
 * request as it was, which still names the booked fixer and the time.
 * `knows` is a fixer who reported the cancellation themselves.
 */
export async function releaseFixersOnCancel(
  before: Request,
  options: { knows?: string | null } = {},
) {
  try {
    const told: Pro[] = [];
    const booked = before.status === "confirmed" ? before.proId : null;
    if (booked && booked !== options.knows) {
      const [pro] = await db
        .select()
        .from(pros)
        .where(eq(pros.id, booked))
        .limit(1);
      if (
        pro &&
        (await tell(pro, before, "visitCancelled", fixerVisitTime(before)))
      ) {
        told.push(pro);
      }
    }
    for (const { pro } of await waitingFixers(before.id)) {
      if (pro.id === booked || pro.id === options.knows) continue;
      if (await tell(pro, before, "cancelled")) told.push(pro);
    }
    await tellOps(before, "cancelled", told);
    return told.length;
  } catch (error) {
    console.error("releaseFixersOnCancel failed", error);
    return 0;
  }
}
