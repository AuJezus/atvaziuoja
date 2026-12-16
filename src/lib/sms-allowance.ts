import { gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { smsLog } from "@/db/schema";

/**
 * The business SIM's plan includes a fixed number of texts; past that each
 * one is billed at the operator's standard rate. Every text sent through the
 * phone is counted so ops hear about it before the allowance runs out.
 */

function envInt(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : fallback;
}

/** Texts included in the SIM's plan per period. 0 = unlimited, no warnings. */
export const smsAllowance = () => envInt("SMS_PLAN_ALLOWANCE", 200);
/** Length of the plan period in days. */
export const smsAllowanceDays = () => envInt("SMS_PLAN_DAYS", 30) || 30;

/**
 * The warning for this count, if it is exactly one of the two moments worth
 * a message: 90% used, and the allowance used up. Exact matches mean each
 * warning is sent once per period, not on every text after it.
 */
export function allowanceWarning(
  count: number,
  allowance: number,
  days: number,
) {
  if (allowance <= 0) return null;
  const nearly = Math.floor(allowance * 0.9);
  if (count === allowance) {
    return `⚠️ SMS limitas išnaudotas: ${count} iš ${allowance} per ${days} d. Kitos žinutės bus apmokestintos standartiniu tarifu. Užsakykite planą su neribotomis SMS.`;
  }
  if (count === nearly) {
    return `⚠️ SMS limitas baigiasi: išsiųsta ${count} iš ${allowance} per ${days} d. Laikas užsakyti planą su neribotomis SMS.`;
  }
  return null;
}

/** Records one sent text and returns a warning to pass on, if one is due. */
export async function countSentSms(now = Date.now()) {
  const allowance = smsAllowance();
  const days = smsAllowanceDays();
  await db.insert(smsLog).values({ createdAt: new Date(now) });
  if (allowance <= 0) return null;
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(smsLog)
    .where(gte(smsLog.createdAt, new Date(now - days * 24 * 60 * 60_000)));
  return allowanceWarning(Number(count), allowance, days);
}
