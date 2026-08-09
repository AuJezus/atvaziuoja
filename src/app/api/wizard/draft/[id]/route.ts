import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { wizardDrafts } from "@/db/schema";
import type { WizardDraftSnapshot } from "@/lib/wizard-draft";
import type { WizardFormValues } from "@/lib/request-schema";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Draft ids are unguessable (nanoid), so these budgets exist to make brute
 * forcing them pointless rather than merely expensive.
 */
const READ_RULES = [
  { limit: 20, windowMs: 60_000 },
  { limit: 120, windowMs: 60 * 60_000 },
];

const DELETE_RULES = [
  { limit: 10, windowMs: 60_000 },
  { limit: 60, windowMs: 60 * 60_000 },
];

/** Longer ids can only be probes — the schema caps saved ids at 40. */
const MAX_ID_LENGTH = 40;

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const limited = rateLimit(request, "draft-read", READ_RULES);
  if (limited) return limited;

  const { id } = await params;
  if (!id || id.length > MAX_ID_LENGTH) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  const [row] = await db
    .select()
    .from(wizardDrafts)
    .where(eq(wizardDrafts.id, id))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  if (row.expiresAt.getTime() < Date.now()) {
    await db.delete(wizardDrafts).where(eq(wizardDrafts.id, id));
    return NextResponse.json({ error: "expired" }, { status: 410 });
  }

  const snapshot: WizardDraftSnapshot = {
    id: row.id,
    step: row.payload.step ?? row.step,
    interviewEditing: Boolean(row.payload.interviewEditing),
    values: (row.payload.values ?? {}) as Partial<WizardFormValues>,
  };

  return NextResponse.json({ draft: snapshot });
}

export async function DELETE(request: Request, { params }: Params) {
  const limited = rateLimit(request, "draft-delete", DELETE_RULES);
  if (limited) return limited;

  const { id } = await params;
  if (!id || id.length > MAX_ID_LENGTH) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  await db.delete(wizardDrafts).where(eq(wizardDrafts.id, id));
  return NextResponse.json({ ok: true as const });
}
