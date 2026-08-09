import type { CategoryId } from "@/config/catalog";

export const WIZARD_SESSION_KEY = "atv_wizard_prefill";

export type WizardPrefill = {
  email: string;
  category?: CategoryId;
};

export function saveWizardPrefill(prefill: WizardPrefill) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(WIZARD_SESSION_KEY, JSON.stringify(prefill));
  } catch {
    // ignore quota / private mode
  }
}

export function readWizardPrefill(): WizardPrefill | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(WIZARD_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WizardPrefill;
    if (!parsed?.email || typeof parsed.email !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}
