import {
  sqliteTable,
  text,
  integer,
  real,
  index,
} from "drizzle-orm/sqlite-core";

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

/** What the admin AI concluded about a request right after it arrived. */
export type AiTriage = {
  /** Two short lines for the person running ops, in English. */
  summary: string;
  priority: "urgent" | "normal" | "low";
  /** Looks like a test, a joke or junk rather than a real job. */
  spamLikely: boolean;
  /** Details a fixer would still need, in English. */
  missing: string[];
  /** One concrete thing to do next, in English. */
  nextStep: string;
  /** Best guess of the Vilnius area id from src/config/pro-options.ts. */
  areaId: string | null;
  /** "rules" when Gemini was unavailable and the fallback filled this in. */
  source: "ai" | "rules";
  at: number;
};

export const proStatuses = ["new", "active", "paused", "rejected"] as const;

export type ProStatus = (typeof proStatuses)[number];

/** Weekdays use ISO numbers (1 = Monday); times are "HH:mm" in Vilnius time. */
export type ProWorkHours = {
  days: number[];
  from: string;
  to: string;
};

/** Fixers who signed up on /meistrams to receive job offers. */
export const pros = sqliteTable("pros", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** E.164 (+3706XXXXXXX) so one person cannot sign up twice. */
  phone: text("phone").notNull().unique(),
  email: text("email"),
  /** Category ids from the catalog. */
  trades: text("trades", { mode: "json" }).$type<string[]>().notNull(),
  /** Vilnius area ids from src/config/pro-options.ts. */
  areas: text("areas", { mode: "json" }).$type<string[]>().notNull(),
  /** Rough weekly availability slot ids from src/config/pro-options.ts. */
  availability: text("availability", { mode: "json" })
    .$type<string[]>()
    .notNull(),
  note: text("note"),
  locale: text("locale").notNull().default("lt"),
  /** When the pro agreed to be contacted with job offers. */
  offersConsentAt: integer("offers_consent_at", {
    mode: "timestamp_ms",
  }).notNull(),
  status: text("status").$type<ProStatus>().notNull().default("new"),
  adminNotes: text("admin_notes"),
  /** Working hours set in the dashboard; null until the pro saves them. */
  workHours: text("work_hours", { mode: "json" }).$type<ProWorkHours | null>(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Pro = typeof pros.$inferSelect;
export type NewPro = typeof pros.$inferInsert;

/** One-time dashboard login links. Only the SHA-256 of the token is stored. */
export const proLoginTokens = sqliteTable("pro_login_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  proId: text("pro_id")
    .notNull()
    .references(() => pros.id),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  usedAt: integer("used_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** Dashboard sessions; the cookie holds the raw token, the row its hash. */
export const proSessions = sqliteTable("pro_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  proId: text("pro_id")
    .notNull()
    .references(() => pros.id),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

/** A pro's own customer book. Atvažiuoja customers are added on assignment. */
export const proClients = sqliteTable(
  "pro_clients",
  {
    id: text("id").primaryKey(),
    proId: text("pro_id")
      .notNull()
      .references(() => pros.id),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    note: text("note"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("pro_clients_pro_idx").on(table.proId)],
);

export type ProClient = typeof proClients.$inferSelect;

export const proJobStatuses = ["scheduled", "done", "cancelled"] as const;
export type ProJobStatus = (typeof proJobStatuses)[number];

/** A visit in the pro's calendar: their own customer or an Atvažiuoja request. */
export const proJobs = sqliteTable(
  "pro_jobs",
  {
    id: text("id").primaryKey(),
    proId: text("pro_id")
      .notNull()
      .references(() => pros.id),
    clientId: text("client_id").references(() => proClients.id),
    /** Set when the job came from an Atvažiuoja request; one job per request. */
    requestId: text("request_id")
      .unique()
      .references(() => requests.id),
    title: text("title").notNull(),
    note: text("note"),
    address: text("address"),
    /** Null while the visit time is not agreed yet. */
    startsAt: integer("starts_at", { mode: "timestamp_ms" }),
    durationMin: integer("duration_min").notNull().default(60),
    status: text("status").$type<ProJobStatus>().notNull().default("scheduled"),
    /** Euros. Planned price while scheduled, earned amount once done. */
    price: real("price"),
    doneAt: integer("done_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("pro_jobs_pro_starts_idx").on(table.proId, table.startsAt)],
);

export type ProJob = typeof proJobs.$inferSelect;

/** Time the pro marked as taken (holiday, own errands) so it is not offered. */
export const proBlocks = sqliteTable(
  "pro_blocks",
  {
    id: text("id").primaryKey(),
    proId: text("pro_id")
      .notNull()
      .references(() => pros.id),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    endsAt: integer("ends_at", { mode: "timestamp_ms" }).notNull(),
    note: text("note"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("pro_blocks_pro_starts_idx").on(table.proId, table.startsAt)],
);

export type ProBlock = typeof proBlocks.$inferSelect;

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
  /** Site language the customer used, so replies go out in it. */
  locale: text("locale").notNull().default("lt"),
  aiTriage: text("ai_triage", { mode: "json" }).$type<AiTriage | null>(),
  /** Customer reply written by the admin AI; sent only after an admin tap. */
  replyDraft: text("reply_draft"),
  replySentAt: integer("reply_sent_at", { mode: "timestamp_ms" }),
  /** Where the customer came from (see src/lib/attribution.ts). */
  source: text("source"),
  sourceMedium: text("source_medium"),
  sourceCampaign: text("source_campaign"),
  referrerHost: text("referrer_host"),
  landingPath: text("landing_path"),
  /** Signed-up pro assigned to the visit; the meistras* fields keep a snapshot. */
  proId: text("pro_id").references(() => pros.id),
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
