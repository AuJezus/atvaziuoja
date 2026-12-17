import type { CategoryId } from "@/config/catalog";
import type { WizardFormValues } from "@/lib/request-schema";
import type { WizardDraftSnapshot } from "@/lib/wizard-draft";

export function createWizardDefaults(options?: {
  category?: string;
  email?: string;
  problems?: string[];
  draft?: WizardDraftSnapshot | null;
}): WizardFormValues {
  const category =
    (options?.draft?.values.category as CategoryId | undefined) ||
    (options?.category as CategoryId | undefined) ||
    ("" as CategoryId);
  const email =
    (typeof options?.draft?.values.email === "string"
      ? options.draft.values.email
      : undefined) ||
    options?.email ||
    "";

  const base: WizardFormValues = {
    category,
    problems:
      (options?.draft?.values.problems as string[] | undefined) ??
      (options?.problems?.length
        ? options.problems
        : category === "nezinau"
          ? ["nezinau"]
          : []),
    description: "",
    imageUrls: [],
    aiSummary: "",
    aiSummaryLt: "",
    aiPriceFrom: null,
    aiPriceTo: null,
    aiDurationFrom: null,
    aiDurationTo: null,
    aiDurationUnit: null,
    aiTranscript: [],
    aiFacts: [],
    aiDone: false,
    aiJobKey: "",
    aiAssistTurnBase: 0,
    estimatedPriceFrom: null,
    estimatedPriceTo: null,
    estimatedDurationFrom: null,
    estimatedDurationTo: null,
    estimatedDurationUnit: null,
    urgency: "siandien",
    address: "",
    addressStructured: null,
    lat: null,
    lon: null,
    addressVerified: false,
    addressUnlisted: false,
    entranceCode: "",
    entryInstructions: "",
    preferredDate: "",
    preferredTimeWindow: "popiet",
    timeFrom: "13:00",
    timeTo: "16:00",
    name: "",
    phone: "",
    email,
    note: "",
    acceptedTerms: false,
    acceptedPrivacy: false,
    marketingConsent: false,
  };

  if (!options?.draft?.values) return base;

  return {
    ...base,
    ...options.draft.values,
    // Never restore consent checks as already accepted.
    acceptedTerms: false,
    acceptedPrivacy: false,
    category: (options.draft.values.category as CategoryId) || base.category,
    problems: (options.draft.values.problems as string[]) ?? base.problems,
    email: (options.draft.values.email as string) || base.email,
    imageUrls: (options.draft.values.imageUrls as string[]) ?? [],
    aiTranscript:
      (options.draft.values.aiTranscript as WizardFormValues["aiTranscript"]) ??
      [],
    aiFacts:
      (options.draft.values.aiFacts as WizardFormValues["aiFacts"]) ?? [],
  };
}
