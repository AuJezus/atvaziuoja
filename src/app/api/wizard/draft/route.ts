import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/db";
import { wizardDrafts } from "@/db/schema";
import {
  draftExpiresAt,
  wizardDraftSaveSchema,
} from "@/lib/wizard-draft";
import {
  rateLimit,
  readJsonBody,
  tooManyRequests,
  consume,
  clientIp,
  hasRateLimitBypass,
} from "@/lib/rate-limit";

/**
 * The wizard autosaves on a 700 ms debounce, so a long session legitimately
 * produces a lot of writes. Kept generous — the expensive part (new rows) is
 * capped separately below.
 */
const SAVE_RULES = [
  { limit: 60, windowMs: 60_000 },
  { limit: 500, windowMs: 60 * 60_000 },
];

/**
 * Inserts get their own, much tighter budget: updating your own draft is
 * cheap, but every new id is a new row holding megabytes of photos.
 */
const CREATE_RULES = [
  { limit: 5, windowMs: 60_000 },
  { limit: 25, windowMs: 60 * 60_000 },
];

/** Whole wizard state including inline photos. */
const MAX_BODY_BYTES = 8_000_000;

export async function PUT(request: Request) {
  const limited = rateLimit(request, "draft-save", SAVE_RULES);
  if (limited) return limited;

  const read = await readJsonBody<unknown>(request, MAX_BODY_BYTES);
  if (!read.ok) return read.response;

  const parsed = wizardDraftSaveSchema.safeParse(read.data);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalidBody" }, { status: 400 });
  }

  const { id, step, interviewEditing, values } = parsed.data;
  const email =
    typeof values.email === "string" ? values.email.trim().toLowerCase() : null;
  const now = new Date();
  const payload = {
    step,
    interviewEditing: Boolean(interviewEditing),
    values,
  };

  if (id) {
    const [existing] = await db
      .select({ id: wizardDrafts.id })
      .from(wizardDrafts)
      .where(eq(wizardDrafts.id, id))
      .limit(1);

    if (existing) {
      await db
        .update(wizardDrafts)
        .set({
          email,
          step,
          payload,
          updatedAt: now,
          expiresAt: draftExpiresAt(now),
        })
        .where(eq(wizardDrafts.id, id));

      return NextResponse.json({ id, ok: true as const });
    }
  }

  if (!hasRateLimitBypass(request.headers)) {
    const created = consume(
      `draft-create:${clientIp(request.headers)}`,
      CREATE_RULES,
    );
    if (!created.ok) return tooManyRequests(created.retryAfterSec);
  }

  const draftId = id ?? nanoid(16);
  await db.insert(wizardDrafts).values({
    id: draftId,
    email,
    step,
    payload,
    createdAt: now,
    updatedAt: now,
    expiresAt: draftExpiresAt(now),
  });

  return NextResponse.json({ id: draftId, ok: true as const });
}
