import { z } from "zod";
import type { WizardFormValues } from "@/lib/request-schema";

export const DRAFT_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export const wizardDraftSaveSchema = z.object({
  id: z.string().min(8).max(40).optional(),
  step: z.number().int().min(0).max(10),
  interviewEditing: z.boolean().optional(),
  values: z.record(z.string(), z.unknown()),
});

export type WizardDraftSaveInput = z.infer<typeof wizardDraftSaveSchema>;

export type WizardDraftSnapshot = {
  id: string;
  step: number;
  interviewEditing: boolean;
  values: Partial<WizardFormValues>;
};

export function draftExpiresAt(from = new Date()) {
  return new Date(from.getTime() + DRAFT_TTL_MS);
}
