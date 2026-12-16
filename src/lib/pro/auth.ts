import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { pros, proLoginTokens, proSessions, type Pro } from "@/db/schema";
import { getAppUrl } from "@/lib/app-url";
import { trackPro } from "@/lib/server-analytics";

const COOKIE_NAME = "atv_pro";
const SESSION_DAYS = 60;
export const PRO_LOGIN_PATH = "/darbastalis/prisijungti";

/** Emailed links are short-lived; links an admin hands over last a week. */
export const EMAIL_LINK_MINUTES = 30;
export const ADMIN_LINK_DAYS = 7;
/** The button in the welcome email: long enough to be opened days later. */
export const WELCOME_LINK_DAYS = 7;
/** A job offer link also opens the dashboard, but only while it is fresh. */
export const OFFER_LOGIN_DAYS = 7;

export function offerCanSignIn(offerCreatedAt: Date, now = new Date()) {
  return (
    now.getTime() - offerCreatedAt.getTime() <
    OFFER_LOGIN_DAYS * 24 * 60 * 60_000
  );
}

const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const newToken = () => randomBytes(32).toString("base64url");

/** Paused and rejected pros cannot sign in. */
export function canUseDashboard(pro: Pick<Pro, "status">) {
  return pro.status === "new" || pro.status === "active";
}

export async function createLoginLink(proId: string, ttlMs: number) {
  const token = newToken();
  await db.insert(proLoginTokens).values({
    tokenHash: hash(token),
    proId,
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return `${getAppUrl()}${PRO_LOGIN_PATH}/${token}`;
}

/** Signs a fixer out everywhere and cancels login links not yet used. */
export async function revokeProAccess(proId: string) {
  await db.delete(proSessions).where(eq(proSessions.proId, proId));
  await db.delete(proLoginTokens).where(eq(proLoginTokens.proId, proId));
}

/** How long a link still works after it was first used. */
const REUSE_GRACE_MS = 10 * 60_000;

function notSpent(now: Date) {
  return or(
    isNull(proLoginTokens.usedAt),
    gt(proLoginTokens.usedAt, new Date(now.getTime() - REUSE_GRACE_MS)),
  );
}

export async function isLoginTokenValid(token: string) {
  const [row] = await db
    .select({ proId: proLoginTokens.proId })
    .from(proLoginTokens)
    .where(
      and(
        eq(proLoginTokens.tokenHash, hash(token)),
        notSpent(new Date()),
        gt(proLoginTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** Sets the session cookie. Callers have already proven who the fixer is. */
export async function startProSession(proId: string) {
  const now = new Date();
  const sessionToken = newToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60_000);
  await db
    .insert(proSessions)
    .values({ tokenHash: hash(sessionToken), proId, expiresAt });
  // Opportunistic cleanup keeps both tables small without a cron job.
  await db.delete(proSessions).where(lt(proSessions.expiresAt, now));
  await db.delete(proLoginTokens).where(lt(proLoginTokens.expiresAt, now));

  const jar = await cookies();
  jar.set(COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/**
 * Use a login token and start a session. The link signs the pro in as soon
 * as it is opened, so a mail scanner that runs the page may use it first.
 * That must not lock the pro out: the link keeps working for a short while
 * after its first use, and is dead after that.
 */
export async function consumeLoginToken(token: string) {
  const now = new Date();
  const [used] = await db
    .update(proLoginTokens)
    .set({ usedAt: sql`coalesce(${proLoginTokens.usedAt}, ${now.getTime()})` })
    .where(
      and(
        eq(proLoginTokens.tokenHash, hash(token)),
        notSpent(now),
        gt(proLoginTokens.expiresAt, now),
      ),
    )
    .returning({ proId: proLoginTokens.proId });
  if (!used) return false;

  const [pro] = await db
    .select()
    .from(pros)
    .where(eq(pros.id, used.proId))
    .limit(1);
  if (!pro || !canUseDashboard(pro)) return false;

  await startProSession(pro.id);
  trackPro(pro, "pro_logged_in");
  return true;
}

/** Cached per request: the layout and the page ask, the database answers once. */
export const getCurrentPro = cache(async (): Promise<Pro | null> => {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const [row] = await db
    .select({ pro: pros })
    .from(proSessions)
    .innerJoin(pros, eq(pros.id, proSessions.proId))
    .where(
      and(
        eq(proSessions.tokenHash, hash(token)),
        gt(proSessions.expiresAt, new Date()),
      ),
    )
    .limit(1);
  if (!row || !canUseDashboard(row.pro)) return null;
  return row.pro;
});

export async function requirePro() {
  const pro = await getCurrentPro();
  if (!pro) redirect(PRO_LOGIN_PATH);
  return pro;
}

export async function endProSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (token) {
    await db.delete(proSessions).where(eq(proSessions.tokenHash, hash(token)));
  }
  jar.delete(COOKIE_NAME);
}
