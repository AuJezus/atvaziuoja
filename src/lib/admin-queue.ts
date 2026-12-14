import { isWaitlistOnly } from "@/config/pro-options";
import type { AiTriage, Pro, Request, RequestStatus } from "@/db/schema";

/**
 * The admin home screen sorts open requests by what the admin has to do next,
 * not by when they arrived. Pure functions only, so they are easy to test.
 */

export type QueueGroupId = "new" | "finding" | "closeout";

export const queueGroups: {
  id: QueueGroupId;
  title: string;
  hint: string;
}[] = [
  {
    id: "new",
    title: "New, reply to the customer",
    hint: "Check the AI draft and send it, then start finding a fixer.",
  },
  {
    id: "finding",
    title: "Finding a fixer",
    hint: "Confirm the visit as soon as a fixer agrees.",
  },
  {
    id: "closeout",
    title: "Confirmed visits to close out",
    hint: "Mark done after the visit happened.",
  },
];

const HOUR = 60 * 60 * 1000;

/** How long a request may sit in a group before it is flagged as overdue. */
const staleAfterMs: Record<QueueGroupId, number> = {
  new: 1 * HOUR,
  finding: 24 * HOUR,
  closeout: 72 * HOUR,
};

type QueueRow = Pick<
  Request,
  "status" | "createdAt" | "updatedAt" | "urgency"
> & {
  aiTriage?: AiTriage | null;
};

export function groupFor(status: RequestStatus): QueueGroupId | null {
  if (status === "new") return "new";
  if (status === "reviewing") return "finding";
  if (status === "confirmed") return "closeout";
  return null;
}

/** Time since the request last moved; new requests count from arrival. */
export function waitingMs(row: QueueRow, now: number) {
  const since = row.status === "new" ? row.createdAt : row.updatedAt;
  return Math.max(0, now - since.getTime());
}

export function isStale(row: QueueRow, now: number) {
  const group = groupFor(row.status);
  if (!group) return false;
  return waitingMs(row, now) > staleAfterMs[group];
}

/** Days an unanswered request may sit before the bulk "close quietly" offers it. */
export const ABANDONED_AFTER_DAYS = 4;

/**
 * Open requests nobody acted on for so long that the customer has moved on.
 * Confirmed visits are never included: those have a fixer and a time.
 */
export function isAbandoned(row: QueueRow, now: number) {
  if (row.status !== "new" && row.status !== "reviewing") return false;
  return waitingMs(row, now) > ABANDONED_AFTER_DAYS * 24 * HOUR;
}

export function ageLabel(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

export function priorityOf(row: QueueRow): AiTriage["priority"] {
  if (row.aiTriage) return row.aiTriage.priority;
  return row.urgency === "planuojama" ? "normal" : "urgent";
}

const priorityRank: Record<AiTriage["priority"], number> = {
  urgent: 0,
  normal: 1,
  low: 2,
};

/** Likely spam sinks to the bottom; then urgent first, then longest waiting. */
export function buildQueue<T extends QueueRow>(rows: T[], now: number) {
  const byGroup = new Map<QueueGroupId, T[]>();
  for (const row of rows) {
    const group = groupFor(row.status);
    if (!group) continue;
    byGroup.set(group, [...(byGroup.get(group) ?? []), row]);
  }

  return queueGroups
    .map((group) => ({
      ...group,
      rows: (byGroup.get(group.id) ?? []).sort((a, b) => {
        const spam =
          Number(a.aiTriage?.spamLikely ?? false) -
          Number(b.aiTriage?.spamLikely ?? false);
        if (spam) return spam;
        const priority =
          priorityRank[priorityOf(a)] - priorityRank[priorityOf(b)];
        if (priority) return priority;
        return waitingMs(b, now) - waitingMs(a, now);
      }),
    }))
    .filter((group) => group.rows.length > 0);
}

type RankablePro = Pick<
  Pro,
  "id" | "trades" | "areas" | "status" | "availability"
>;

/**
 * Best signed-up fixers for a request: same trade first, then same area,
 * then already-approved ones, then those who take same-day calls for urgent
 * jobs. Returns every pro so odd jobs can still be assigned by hand.
 */
export function rankPros<T extends RankablePro>(
  pros: T[],
  request: { category: string; areaId: string | null; urgent: boolean },
) {
  const score = (pro: T) => {
    const trade = pro.trades.includes(request.category);
    const area =
      pro.areas.includes("all") ||
      (request.areaId ? pro.areas.includes(request.areaId) : false);
    return (
      // Fixers who only work in a waitlist city cannot take a Vilnius job.
      (isWaitlistOnly(pro.areas) ? -16 : 0) +
      (trade ? 8 : 0) +
      (area ? 4 : 0) +
      (pro.status === "active" ? 2 : 0) +
      (request.urgent && pro.availability.includes("urgent") ? 1 : 0)
    );
  };

  return pros
    .map((pro) => ({
      pro,
      score: score(pro),
      tradeMatch: pro.trades.includes(request.category),
      areaMatch:
        pro.areas.includes("all") ||
        (request.areaId ? pro.areas.includes(request.areaId) : false),
    }))
    .sort((a, b) => b.score - a.score);
}
