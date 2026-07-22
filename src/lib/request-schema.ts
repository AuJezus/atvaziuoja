import { z } from "zod";
import { categories, urgencyOptions } from "@/config/catalog";

const categoryIds = categories.map((category) => category.id) as [
  (typeof categories)[number]["id"],
  ...(typeof categories)[number]["id"][],
];

const urgencyIds = urgencyOptions.map((option) => option.id) as [
  (typeof urgencyOptions)[number]["id"],
  ...(typeof urgencyOptions)[number]["id"][],
];

const categorySchema = z.enum(categoryIds, {
  message: "Pasirinkite specialistą.",
});

const urgencySchema = z.enum(urgencyIds, {
  message: "Pasirinkite skubumą.",
});

const problemsSchema = z
  .array(z.string().min(1))
  .min(1, "Pasirinkite bent vieną problemą.");

// Lithuanian mobile: +370 6XX XXXXX. Accepted prefixes: +370 / 370 / 8 / 0,
// always followed by 6 and exactly 7 more digits.
const LT_MOBILE_REGEX = /^(?:\+370|370|8|0)6\d{7}$/;

const phoneSchema = z
  .string()
  .trim()
  .min(1, "Įveskite telefono numerį.")
  .refine(
    (value) => LT_MOBILE_REGEX.test(value.replace(/[\s\-()]/g, "")),
    "Įveskite galiojantį lietuvišką mobilųjį numerį, pvz. +37061234567 arba 061234567.",
  );

const descriptionSchema = z
  .string()
  .trim()
  .max(2000, "Aprašymas per ilgas (maks. 2000 simbolių).")
  .optional()
  .or(z.literal(""));

const noteSchema = z
  .string()
  .trim()
  .max(1000, "Pastaba per ilga (maks. 1000 simbolių).")
  .optional()
  .or(z.literal(""));

const addressSchema = z
  .string()
  .trim()
  .min(3, "Įveskite adresą Vilniuje.")
  .max(300, "Adresas per ilgas.");

const nameSchema = z
  .string()
  .trim()
  .min(2, "Įveskite vardą (bent 2 simboliai).")
  .max(120, "Vardas per ilgas.");

const emailSchema = z
  .string()
  .trim()
  .min(1, "Įveskite el. pašto adresą.")
  .email("Įveskite galiojantį el. pašto adresą.");

const preferredDateSchema = z.string().optional().or(z.literal(""));
const timeWindowSchema = z.string().min(1, "Pasirinkite laiko langą.");

// Keeps every wizard value in resolver output while only the active step
// replaces relaxed fields with their constrained counterpart.
const wizardBaseSchema = z.object({
  category: categorySchema,
  problems: z.array(z.string()),
  description: z.string().optional().or(z.literal("")),
  urgency: urgencySchema,
  address: z.string(),
  preferredDate: preferredDateSchema,
  preferredTimeWindow: z.string(),
  name: z.string(),
  phone: z.string(),
  email: z.string(),
  note: z.string().optional().or(z.literal("")),
});

const serviceStepSchema = wizardBaseSchema;

const problemStepSchema = wizardBaseSchema
  .extend({
    problems: problemsSchema,
    description: descriptionSchema,
  })
  .superRefine((data, ctx) => {
    const needsDescription =
      data.category === "nezinau" || data.problems.includes("nezinau");

    if (needsDescription && (data.description?.trim().length ?? 0) < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "Aprašykite problemą bent keliais žodžiais.",
      });
    }
  });

const scheduleStepSchema = wizardBaseSchema
  .extend({
    address: addressSchema,
    preferredTimeWindow: timeWindowSchema,
  })
  .superRefine((data, ctx) => {
    if (data.urgency === "planuojama" && !data.preferredDate?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredDate"],
        message: "Pasirinkite pageidaujamą datą.",
      });
    }
  });

const contactStepSchema = wizardBaseSchema.extend({
  name: nameSchema,
  phone: phoneSchema,
  email: emailSchema,
  note: noteSchema,
});

export const wizardStepSchemas = [
  serviceStepSchema,
  problemStepSchema,
  scheduleStepSchema,
  contactStepSchema,
] as const;

export const createRequestSchema = z
  .object({
    category: categorySchema,
    problems: problemsSchema,
    description: descriptionSchema,
    urgency: urgencySchema,
    address: addressSchema,
    preferredDate: preferredDateSchema,
    preferredTimeWindow: timeWindowSchema,
    name: nameSchema,
    phone: phoneSchema,
    email: emailSchema,
    note: noteSchema,
  })
  .superRefine((data, ctx) => {
    const needsDescription =
      data.category === "nezinau" || data.problems.includes("nezinau");
    if (needsDescription && (data.description?.trim().length ?? 0) < 5) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "Aprašykite problemą bent keliais žodžiais.",
      });
    }

    if (data.urgency === "planuojama" && !data.preferredDate?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredDate"],
        message: "Pasirinkite pageidaujamą datą.",
      });
    }
  });

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type WizardFormValues = CreateRequestInput;

export const fieldSchemas = {
  name: nameSchema,
  phone: phoneSchema,
  email: emailSchema,
  address: addressSchema,
  description: descriptionSchema,
  note: noteSchema,
} as const;
