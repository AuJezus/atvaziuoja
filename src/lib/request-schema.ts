import { looksLikeAddress } from "@/lib/address-match";
import { isServedAddress } from "@/lib/service-area";
import { z } from "zod";
import {
  categories,
  needsProblemDescription,
  timeWindows,
  urgencyOptions,
  WORK_HOUR_END,
  WORK_HOUR_START,
} from "@/config/catalog";

// All error messages are keys under the "wizard.errors" namespace and are
// translated where they get displayed (wizard) or returned (server action).

const categoryIds = categories.map((category) => category.id) as [
  (typeof categories)[number]["id"],
  ...(typeof categories)[number]["id"][],
];

const urgencyIds = urgencyOptions.map((option) => option.id) as [
  (typeof urgencyOptions)[number]["id"],
  ...(typeof urgencyOptions)[number]["id"][],
];

const timeWindowIds = timeWindows.map((option) => option.id) as [
  (typeof timeWindows)[number]["id"],
  ...(typeof timeWindows)[number]["id"][],
];

const categorySchema = z.enum(categoryIds, { message: "category" });
const urgencySchema = z.enum(urgencyIds, { message: "urgency" });
const timeWindowSchema = z.enum(timeWindowIds, { message: "timeWindow" });
const problemsSchema = z.array(z.string().min(1)).min(1, "problems");

// Lithuanian mobile: +370 6XX XXXXX. Accepted prefixes: +370 / 370 / 8 / 0,
// always followed by 6 and exactly 7 more digits.
const LT_MOBILE_REGEX = /^(?:\+370|370|8|0)6\d{7}$/;

const phoneSchema = z
  .string()
  .trim()
  .min(1, "phoneRequired")
  .refine(
    (value) => LT_MOBILE_REGEX.test(value.replace(/[\s\-()]/g, "")),
    "phoneInvalid",
  );

const descriptionSchema = z
  .string()
  .trim()
  .max(2000, "descriptionTooLong")
  .optional()
  .or(z.literal(""));

const noteSchema = z
  .string()
  .trim()
  .max(1000, "noteTooLong")
  .optional()
  .or(z.literal(""));

const addressSchema = z
  .string()
  .trim()
  .min(3, "addressRequired")
  .max(300, "addressTooLong");

const nameSchema = z
  .string()
  .trim()
  .min(2, "nameRequired")
  .max(120, "nameTooLong");

const emailSchema = z
  .string()
  .trim()
  .min(1, "emailRequired")
  .email("emailInvalid");

const preferredDateSchema = z.string().optional().or(z.literal(""));

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function parseMinutes(value: string): number | null {
  if (!HHMM_REGEX.test(value)) return null;
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

function isWithinWorkingHours(value: string): boolean {
  const minutes = parseMinutes(value);
  if (minutes == null) return false;
  return minutes >= WORK_HOUR_START * 60 && minutes <= WORK_HOUR_END * 60;
}

const timeOfDaySchema = z
  .string()
  .optional()
  .or(z.literal(""))
  .refine((value) => !value || isWithinWorkingHours(value), "timeOutOfHours");

const addressStructuredSchema = z
  .object({
    addressText: z.string(),
    street: z.string().nullable().optional(),
    building: z.string().nullable().optional(),
    flat: z.string().nullable().optional(),
    postCode: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    municipality: z.string().nullable().optional(),
  })
  .nullable()
  .optional();

const durationUnitSchema = z.enum(["hours", "days"]).optional().nullable();

const aiMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  /** Photos sent with this turn — kept next to the bubble in the chat UI. */
  imageUrls: z.array(z.string()).optional(),
});

const aiFactSchema = z.object({
  key: z.string(),
  label: z.string(),
  value: z.string(),
});

// Keeps every wizard value in resolver output while only the active step
// replaces relaxed fields with their constrained counterpart.
const wizardBaseSchema = z.object({
  category: categorySchema,
  problems: z.array(z.string()),
  description: z.string().optional().or(z.literal("")),
  imageUrls: z.array(z.string()).default([]),
  aiSummary: z.string().optional().or(z.literal("")),
  aiSummaryLt: z.string().optional().or(z.literal("")),
  aiPriceFrom: z.number().optional().nullable(),
  aiPriceTo: z.number().optional().nullable(),
  aiDurationFrom: z.number().optional().nullable(),
  aiDurationTo: z.number().optional().nullable(),
  aiDurationUnit: durationUnitSchema,
  aiTranscript: z.array(aiMessageSchema).default([]),
  aiFacts: z.array(aiFactSchema).default([]),
  aiDone: z.boolean().default(false),
  aiJobKey: z.string().default(""),
  /** Assistant messages that existed when the current job-key segment started. */
  aiAssistTurnBase: z.number().int().min(0).default(0),
  estimatedPriceFrom: z.number().optional().nullable(),
  estimatedPriceTo: z.number().optional().nullable(),
  estimatedDurationFrom: z.number().optional().nullable(),
  estimatedDurationTo: z.number().optional().nullable(),
  estimatedDurationUnit: durationUnitSchema,
  urgency: urgencySchema,
  address: z.string(),
  addressStructured: addressStructuredSchema,
  lat: z.number().optional().nullable(),
  lon: z.number().optional().nullable(),
  addressVerified: z.boolean().default(false),
  /** Typed by hand and accepted because the lookup had nothing to offer. */
  addressUnlisted: z.boolean().default(false),
  entranceCode: z.string().optional().or(z.literal("")),
  entryInstructions: z.string().optional().or(z.literal("")),
  preferredDate: preferredDateSchema,
  preferredTimeWindow: z.string(),
  timeFrom: z.string().optional().or(z.literal("")),
  timeTo: z.string().optional().or(z.literal("")),
  name: z.string(),
  phone: z.string(),
  email: z.string(),
  note: z.string().optional().or(z.literal("")),
  acceptedTerms: z.boolean().default(false),
  acceptedPrivacy: z.boolean().default(false),
  marketingConsent: z.boolean().default(false),
});

const problemsStepSchema = wizardBaseSchema.extend({
  problems: problemsSchema,
});

const describeStepSchema = wizardBaseSchema
  .extend({
    problems: problemsSchema,
    description: descriptionSchema,
  })
  .superRefine((data, ctx) => {
    if (
      needsProblemDescription(data.category, data.problems) &&
      (data.description?.trim().length ?? 0) < 5
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "descriptionRequired",
      });
    }
  });

const scheduleStepSchema = wizardBaseSchema
  .extend({
    address: addressSchema,
    preferredTimeWindow: timeWindowSchema,
    timeFrom: timeOfDaySchema,
    timeTo: timeOfDaySchema,
    entranceCode: z
      .string()
      .trim()
      .max(40, "entranceCodeTooLong")
      .optional()
      .or(z.literal("")),
    entryInstructions: z
      .string()
      .trim()
      .max(500, "entryInstructionsTooLong")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (!data.addressVerified && !data.addressUnlisted) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        // Nothing to pick from when the text is not an address at all.
        message: looksLikeAddress(data.address)
          ? "addressSelectRequired"
          : "addressRequired",
      });
    } else if (!isServedAddress(data.addressStructured)) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        message: "addressOutOfArea",
      });
    }

    if (data.urgency === "planuojama" && !data.preferredDate?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredDate"],
        message: "dateRequired",
      });
    }

    if (data.preferredTimeWindow === "custom") {
      if (!data.timeFrom?.trim() || !data.timeTo?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["timeFrom"],
          message: "customTimeRequired",
        });
        return;
      }
      const from = parseMinutes(data.timeFrom);
      const to = parseMinutes(data.timeTo);
      if (from == null || to == null || from >= to) {
        ctx.addIssue({
          code: "custom",
          path: ["timeTo"],
          message: "customTimeInvalid",
        });
      }
    }
  });

const confirmStepSchema = wizardBaseSchema;

const contactStepSchema = wizardBaseSchema.extend({
  name: nameSchema,
  phone: phoneSchema,
  email: emailSchema,
  note: noteSchema,
  acceptedTerms: z.literal(true, { message: "termsRequired" }),
  acceptedPrivacy: z.literal(true, { message: "privacyRequired" }),
});

export const wizardStepSchemas = [
  problemsStepSchema,
  describeStepSchema,
  scheduleStepSchema,
  confirmStepSchema,
  contactStepSchema,
] as const;

export const createRequestSchema = z
  .object({
    category: categorySchema,
    problems: problemsSchema,
    description: descriptionSchema,
    imageUrls: z.array(z.string()).default([]),
    aiSummary: z.string().optional().or(z.literal("")),
    aiSummaryLt: z.string().optional().or(z.literal("")),
    aiPriceFrom: z.number().optional().nullable(),
    aiPriceTo: z.number().optional().nullable(),
    aiDurationFrom: z.number().optional().nullable(),
    aiDurationTo: z.number().optional().nullable(),
    aiDurationUnit: durationUnitSchema,
    aiTranscript: z.array(aiMessageSchema).default([]),
    aiFacts: z.array(aiFactSchema).default([]),
    aiDone: z.boolean().default(false),
    estimatedPriceFrom: z.number().optional().nullable(),
    estimatedPriceTo: z.number().optional().nullable(),
    estimatedDurationFrom: z.number().optional().nullable(),
    estimatedDurationTo: z.number().optional().nullable(),
    estimatedDurationUnit: durationUnitSchema,
    urgency: urgencySchema,
    address: addressSchema,
    addressStructured: addressStructuredSchema,
    lat: z.number().optional().nullable(),
    lon: z.number().optional().nullable(),
    addressVerified: z.boolean(),
    addressUnlisted: z.boolean().optional().default(false),
    entranceCode: z.string().trim().max(40).optional().or(z.literal("")),
    entryInstructions: z.string().trim().max(500).optional().or(z.literal("")),
    preferredDate: preferredDateSchema,
    preferredTimeWindow: timeWindowSchema,
    timeFrom: timeOfDaySchema,
    timeTo: timeOfDaySchema,
    name: nameSchema,
    phone: phoneSchema,
    email: emailSchema,
    note: noteSchema,
    acceptedTerms: z.literal(true, { message: "termsRequired" }),
    acceptedPrivacy: z.literal(true, { message: "privacyRequired" }),
    marketingConsent: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      needsProblemDescription(data.category, data.problems) &&
      (data.description?.trim().length ?? 0) < 5
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "descriptionRequired",
      });
    }

    if (!data.addressVerified && !data.addressUnlisted) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        // Nothing to pick from when the text is not an address at all.
        message: looksLikeAddress(data.address)
          ? "addressSelectRequired"
          : "addressRequired",
      });
    } else if (!isServedAddress(data.addressStructured)) {
      ctx.addIssue({
        code: "custom",
        path: ["address"],
        message: "addressOutOfArea",
      });
    }

    if (data.urgency === "planuojama" && !data.preferredDate?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredDate"],
        message: "dateRequired",
      });
    }

    if (data.preferredTimeWindow === "custom") {
      if (!data.timeFrom?.trim() || !data.timeTo?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["timeFrom"],
          message: "customTimeRequired",
        });
      } else {
        const from = parseMinutes(data.timeFrom);
        const to = parseMinutes(data.timeTo);
        if (from == null || to == null || from >= to) {
          ctx.addIssue({
            code: "custom",
            path: ["timeTo"],
            message: "customTimeInvalid",
          });
        }
      }
    }
  });

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type WizardFormValues = z.infer<typeof wizardBaseSchema>;

export const fieldSchemas = {
  name: nameSchema,
  phone: phoneSchema,
  email: emailSchema,
  address: addressSchema,
  description: descriptionSchema,
  note: noteSchema,
} as const;

export const leadCaptureSchema = z.object({
  email: emailSchema,
  category: categorySchema.optional(),
  source: z.enum(["hero", "wizard", "waitlist"]).default("hero"),
  /** Only with source "waitlist": the city the customer asked about. */
  city: z.string().trim().max(80).optional(),
});

export type LeadCaptureInput = z.infer<typeof leadCaptureSchema>;
