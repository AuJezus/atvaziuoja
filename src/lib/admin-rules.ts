import type { ProStatus, Request, RequestStatus } from "@/db/schema";

/**
 * What the admin may and may not do to a request or a fixer. Pure functions,
 * shared by the admin screens and the remote admin tools, so both refuse the
 * same things with the same words.
 */

export const adminProblems = {
  "needs-fixer":
    "Nothing was confirmed: pick a fixer or type a name, and give an arrival window.",
  closed:
    "Nothing was sent: this request is closed. Set its status back to Finding fixer first.",
  "fixer-off":
    "Nothing was confirmed: that fixer is paused or rejected. Pick another one, or set them to Active first.",
  "confirm-first":
    "Status not changed: use Confirm visit instead, so the customer gets the fixer and the time.",
  "no-link":
    "No link was created: paused and rejected fixers cannot sign in. Set them to New or Active first.",
} as const;

export type AdminProblem = keyof typeof adminProblems;

export function isAdminProblem(value: unknown): value is AdminProblem {
  return typeof value === "string" && value in adminProblems;
}

export function isClosed(status: RequestStatus) {
  return status === "done" || status === "cancelled";
}

/**
 * A fixer whose name starts with this is our own test account: it can use
 * the dashboard like anyone, but is never suggested for or booked on a
 * customer's request and is left out of the counts.
 */
export const TEST_PRO_PREFIX = "TESTAS";

export function isTestPro(pro: { name: string }) {
  return pro.name.trim().toUpperCase().startsWith(TEST_PRO_PREFIX);
}

/** Only new and approved fixers get jobs and dashboard access. */
export function fixerIsOn(status: ProStatus) {
  return status === "new" || status === "active";
}

/**
 * "Confirmed" promises the customer a fixer and a time, so it can only be set
 * by confirming a visit. A request that already has both may be moved back to
 * it (for example after "done" was tapped by mistake).
 */
export function statusChangeProblem(
  existing: Pick<Request, "meistrasName" | "arrivalWindow">,
  next: RequestStatus,
): AdminProblem | null {
  if (
    next === "confirmed" &&
    !(existing.meistrasName && existing.arrivalWindow)
  )
    return "confirm-first";
  return null;
}

/** Moving a confirmed visit back to the search means the fixer fell through. */
export function dropsVisit(from: RequestStatus, to: RequestStatus) {
  return from === "confirmed" && (to === "new" || to === "reviewing");
}

/**
 * Internal English texts that older versions stored as the cancel reason.
 * Customers must not see them on their status page.
 */
const INTERNAL_CANCEL_REASONS = new Set([
  "Closed without contact: no fixer was found in time",
  "Cancelled by admin",
]);

/** The cancel reason as a customer may see it, or null to show none. */
export function customerCancelReason(reason: string | null | undefined) {
  const text = reason?.trim();
  if (!text || INTERNAL_CANCEL_REASONS.has(text)) return null;
  return text;
}
