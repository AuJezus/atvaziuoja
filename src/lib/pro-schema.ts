import { z } from "zod";
import {
  proAreaIds,
  proAvailabilityIds,
  proTradeIds,
  proWaitlistAreaIds,
} from "@/config/pro-options";

// Error messages are keys under the "pros.errors" namespace, translated by
// the sign-up form.

// Lithuanian mobile: +370 6XX XXXXX. Accepted prefixes: +370 / 370 / 8 / 0.
const LT_MOBILE_REGEX = /^(?:\+370|370|8|0)6\d{7}$/;

function compactPhone(value: string) {
  return value.replace(/[\s\-()]/g, "");
}

/** +3706XXXXXXX, so the same number always maps to the same pro row. */
export function normalizeProPhone(value: string) {
  return `+370${compactPhone(value).slice(-8)}`;
}

function idList(allowed: readonly string[], message: string) {
  return z
    .array(z.string())
    .transform((ids) => [...new Set(ids)].filter((id) => allowed.includes(id)))
    .refine((ids) => ids.length > 0, message);
}

export const proSignupSchema = z.object({
  name: z.string().trim().min(2, "nameRequired").max(120, "nameTooLong"),
  phone: z
    .string()
    .trim()
    .min(1, "phoneRequired")
    .refine(
      (value) => LT_MOBILE_REGEX.test(compactPhone(value)),
      "phoneInvalid",
    ),
  // Required: job offers and the dashboard sign-in link both go by email.
  email: z
    .string()
    .trim()
    .min(1, "emailRequired")
    .max(200, "emailInvalid")
    .refine((value) => z.email().safeParse(value).success, "emailInvalid"),
  trades: idList(proTradeIds, "tradesRequired"),
  areas: idList([...proAreaIds, ...proWaitlistAreaIds], "areasRequired"),
  availability: idList(proAvailabilityIds, "availabilityRequired"),
  note: z.string().trim().max(1000, "noteTooLong").optional(),
  offersConsent: z.literal(true, { message: "consentRequired" }),
  /** Honeypot — real people never see or fill this field. */
  website: z.string().optional(),
});

export type ProSignupInput = z.input<typeof proSignupSchema>;
