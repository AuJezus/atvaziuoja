import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const requestStatuses = [
  "new",
  "reviewing",
  "confirmed",
  "done",
  "cancelled",
] as const;

export type RequestStatus = (typeof requestStatuses)[number];

export type AddressStructured = {
  addressText: string;
  street?: string | null;
  building?: string | null;
  flat?: string | null;
  postCode?: string | null;
  city?: string | null;
  municipality?: string | null;
};

export type AiMessage = {
  role: "user" | "assistant";
  content: string;
};

/** One answered question from the wizard interview, shown in the meistras brief. */
export type AiFact = {
  key: string;
  label: string;
  value: string;
};

export const leads = sqliteTable("leads", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  category: text("category"),
  source: text("source").notNull().default("hero"),
  marketingConsent: integer("marketing_consent", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Lead = typeof leads.$inferSelect;
export type NewLead = typeof leads.$inferInsert;

/** In-progress wizard state so refresh / tab close does not lose the flow. */
export type WizardDraftPayload = {
  step: number;
  interviewEditing?: boolean;
  values: Record<string, unknown>;
};

export const wizardDrafts = sqliteTable("wizard_drafts", {
  id: text("id").primaryKey(),
  email: text("email"),
  step: integer("step").notNull().default(0),
  payload: text("payload", { mode: "json" })
    .$type<WizardDraftPayload>()
    .notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
});

export type WizardDraft = typeof wizardDrafts.$inferSelect;
export type NewWizardDraft = typeof wizardDrafts.$inferInsert;

export const requests = sqliteTable("requests", {
  id: text("id").primaryKey(),
  publicCode: text("public_code").notNull().unique(),
  category: text("category").notNull(),
  problems: text("problems", { mode: "json" }).$type<string[]>().notNull(),
  description: text("description"),
  urgency: text("urgency").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull().default("Vilnius"),
  addressStructured: text("address_structured", { mode: "json" }).$type<
    AddressStructured | null
  >(),
  lat: real("lat"),
  lon: real("lon"),
  entranceCode: text("entrance_code"),
  entryInstructions: text("entry_instructions"),
  preferredDate: text("preferred_date"),
  preferredTimeWindow: text("preferred_time_window"),
  timeFrom: text("time_from"),
  timeTo: text("time_to"),
  imageUrls: text("image_urls", { mode: "json" }).$type<string[] | null>(),
  aiSummary: text("ai_summary"),
  aiSummaryLt: text("ai_summary_lt"),
  aiPriceFrom: real("ai_price_from"),
  aiPriceTo: real("ai_price_to"),
  aiDurationFrom: real("ai_duration_from"),
  aiDurationTo: real("ai_duration_to"),
  aiDurationUnit: text("ai_duration_unit"),
  aiTranscript: text("ai_transcript", { mode: "json" }).$type<
    AiMessage[] | null
  >(),
  aiFacts: text("ai_facts", { mode: "json" }).$type<AiFact[] | null>(),
  aiDone: integer("ai_done", { mode: "boolean" }).notNull().default(false),
  estimatedPriceFrom: real("estimated_price_from"),
  estimatedPriceTo: real("estimated_price_to"),
  estimatedDurationFrom: real("estimated_duration_from"),
  estimatedDurationTo: real("estimated_duration_to"),
  estimatedDurationUnit: text("estimated_duration_unit"),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  note: text("note"),
  acceptedTermsAt: integer("accepted_terms_at", { mode: "timestamp_ms" }),
  acceptedPrivacyAt: integer("accepted_privacy_at", { mode: "timestamp_ms" }),
  marketingConsent: integer("marketing_consent", { mode: "boolean" })
    .notNull()
    .default(false),
  status: text("status").$type<RequestStatus>().notNull().default("new"),
  cancelReason: text("cancel_reason"),
  adminNotes: text("admin_notes"),
  meistrasName: text("meistras_name"),
  meistrasRole: text("meistras_role"),
  meistrasPhone: text("meistras_phone"),
  arrivalWindow: text("arrival_window"),
  meistrasNote: text("meistras_note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Request = typeof requests.$inferSelect;
export type NewRequest = typeof requests.$inferInsert;
