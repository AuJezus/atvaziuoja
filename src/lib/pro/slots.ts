import type { ProWorkHours } from "@/db/schema";
import { vilniusToMs, weekday } from "@/lib/pro/time";

export const DEFAULT_WORK_HOURS: ProWorkHours = {
  days: [1, 2, 3, 4, 5],
  from: "08:00",
  to: "18:00",
};

/** Gaps shorter than this are not worth offering to a customer. */
const MIN_SLOT_MS = 60 * 60_000;

export type Interval = { start: number; end: number };

/**
 * Free time on one Vilnius day: working hours minus everything busy.
 * `notBefore` drops the part of today that has already passed.
 */
export function freeSlots(
  day: string,
  hours: ProWorkHours,
  busy: Interval[],
  notBefore = 0,
): Interval[] {
  if (!hours.days.includes(weekday(day))) return [];

  const dayStart = vilniusToMs(day, hours.from);
  const dayEnd = vilniusToMs(day, hours.to);
  if (dayEnd <= dayStart) return [];

  const sorted = busy
    .filter((item) => item.end > dayStart && item.start < dayEnd)
    .sort((a, b) => a.start - b.start);

  const free: Interval[] = [];
  let cursor = Math.max(dayStart, notBefore);
  for (const item of sorted) {
    if (item.start - cursor >= MIN_SLOT_MS) {
      free.push({ start: cursor, end: item.start });
    }
    cursor = Math.max(cursor, item.end);
  }
  if (dayEnd - cursor >= MIN_SLOT_MS) free.push({ start: cursor, end: dayEnd });
  return free;
}
