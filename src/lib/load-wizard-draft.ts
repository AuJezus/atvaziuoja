import { eq } from "drizzle-orm";
import { db } from "@/db";
import { wizardDrafts } from "@/db/schema";
import type { WizardDraftSnapshot } from "@/lib/wizard-draft";
import type { WizardFormValues } from "@/lib/request-schema";

export async function loadWizardDraft(
  id: string | undefined,
): Promise<WizardDraftSnapshot | null> {
  if (!id?.trim()) return null;

  const [row] = await db
    .select()
    .from(wizardDrafts)
    .where(eq(wizardDrafts.id, id.trim()))
    .limit(1);

  if (!row) return null;

  if (row.expiresAt.getTime() < Date.now()) {
    await db.delete(wizardDrafts).where(eq(wizardDrafts.id, row.id));
    return null;
  }

  return {
    id: row.id,
    step: row.payload.step ?? row.step,
    interviewEditing: Boolean(row.payload.interviewEditing),
    values: (row.payload.values ?? {}) as Partial<WizardFormValues>,
  };
}
