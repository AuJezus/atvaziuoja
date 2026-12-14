import { and, desc, eq, gt, lt } from "drizzle-orm";
import { db } from "@/db";
import {
  proBlocks,
  proClients,
  proJobs,
  type Pro,
  type ProJob,
} from "@/db/schema";
import { DEFAULT_WORK_HOURS, freeSlots, type Interval } from "@/lib/pro/slots";
import { addDays, vilniusToMs } from "@/lib/pro/time";

export type JobRow = ProJob & {
  clientName: string | null;
  clientPhone: string | null;
};

/** A solo fixer has a few hundred jobs a year, so loading them all is fine. */
export async function loadJobs(proId: string): Promise<JobRow[]> {
  const rows = await db
    .select({
      job: proJobs,
      clientName: proClients.name,
      clientPhone: proClients.phone,
    })
    .from(proJobs)
    .leftJoin(proClients, eq(proClients.id, proJobs.clientId))
    .where(eq(proJobs.proId, proId))
    .orderBy(desc(proJobs.startsAt))
    .limit(2000);
  return rows.map((row) => ({
    ...row.job,
    clientName: row.clientName,
    clientPhone: row.clientPhone,
  }));
}

export async function loadJob(proId: string, id: string) {
  const [row] = await db
    .select({ job: proJobs, client: proClients })
    .from(proJobs)
    .leftJoin(proClients, eq(proClients.id, proJobs.clientId))
    .where(and(eq(proJobs.id, id), eq(proJobs.proId, proId)))
    .limit(1);
  return row ?? null;
}

export function loadClients(proId: string) {
  return db
    .select()
    .from(proClients)
    .where(eq(proClients.proId, proId))
    .orderBy(proClients.name);
}

export function loadBlocks(proId: string, fromMs: number, toMs: number) {
  return db
    .select()
    .from(proBlocks)
    .where(
      and(
        eq(proBlocks.proId, proId),
        gt(proBlocks.endsAt, new Date(fromMs)),
        lt(proBlocks.startsAt, new Date(toMs)),
      ),
    )
    .orderBy(proBlocks.startsAt);
}

export function workHoursOf(pro: Pick<Pro, "workHours">) {
  return pro.workHours ?? DEFAULT_WORK_HOURS;
}

export const jobEnd = (job: ProJob) =>
  (job.startsAt?.getTime() ?? 0) + job.durationMin * 60_000;

/** Scheduled or finished visits take calendar time; cancelled ones do not. */
export function busyIntervals(
  jobs: ProJob[],
  blocks: { startsAt: Date; endsAt: Date }[],
): Interval[] {
  return [
    ...jobs
      .filter((job) => job.startsAt && job.status !== "cancelled")
      .map((job) => ({ start: job.startsAt!.getTime(), end: jobEnd(job) })),
    ...blocks.map((block) => ({
      start: block.startsAt.getTime(),
      end: block.endsAt.getTime(),
    })),
  ];
}

export function dayBounds(day: string) {
  return {
    start: vilniusToMs(day, "00:00"),
    end: vilniusToMs(addDays(day, 1), "00:00"),
  };
}

export function freeSlotsForDay(
  day: string,
  pro: Pick<Pro, "workHours">,
  busy: Interval[],
  nowMs: number,
) {
  return freeSlots(day, workHoursOf(pro), busy, nowMs);
}
