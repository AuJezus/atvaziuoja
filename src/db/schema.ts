import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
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

/**
 * What a pro prints on quotes, invoices and cash receipts. The dashboard
 * serves individuali veikla pagal pažymą that is not registered for VAT.
 */
export type ProSeller = {
  legalName: string;
  /** Individualios veiklos pažymos numeris. */
  certNo: string;
  address: string;
  iban: string | null;
  bank: string | null;
  /** Invoice series, e.g. "SF"; the pro may start a new one each year. */
  invoiceSeries: string;
  /** Lets a pro carry on the numbering they used before the dashboard. */
  invoiceStart: number;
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
  /** Seller details for documents; null until the pro fills them in. */
  seller: text("seller", { mode: "json" }).$type<ProSeller | null>(),
  /**
   * How the pro counts expenses: "flat" = 30 % of income with no documents,
   * "actual" = real expenses backed by documents. Null until they choose.
   */
  expenseMethod: text("expense_method").$type<"flat" | "actual">(),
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
  (table) => [
    index("pro_blocks_pro_starts_idx").on(table.proId, table.startsAt),
  ],
);

export type ProBlock = typeof proBlocks.$inferSelect;

export const proDocumentKinds = ["quote", "invoice", "receipt"] as const;
export type ProDocumentKind = (typeof proDocumentKinds)[number];

export type ProDocumentLine = {
  name: string;
  unit: string;
  qty: number;
  /** Euros per unit. */
  price: number;
};

/** Seller as printed on the document, frozen at the moment of issue. */
export type ProDocumentSeller = {
  legalName: string;
  certNo: string;
  address: string;
  phone: string | null;
  email: string | null;
  iban: string | null;
  bank: string | null;
};

export type ProDocumentBuyer = {
  name: string;
  /** Company or personal code; optional for private customers. */
  code: string | null;
  address: string | null;
};

/**
 * Quotes (sąmatos), invoices (sąskaitos faktūros) and cash receipts (pinigų
 * priėmimo kvitai). A document is never edited after issue: a mistake is
 * fixed by voiding it and issuing a new one, so numbering stays gap-free.
 */
export const proDocuments = sqliteTable(
  "pro_documents",
  {
    id: text("id").primaryKey(),
    proId: text("pro_id")
      .notNull()
      .references(() => pros.id),
    kind: text("kind").$type<ProDocumentKind>().notNull(),
    series: text("series").notNull(),
    number: integer("number").notNull(),
    clientId: text("client_id").references(() => proClients.id),
    jobId: text("job_id").references(() => proJobs.id),
    /** Invoice made from a quote, or receipt issued for an invoice. */
    parentId: text("parent_id"),
    seller: text("seller", { mode: "json" })
      .$type<ProDocumentSeller>()
      .notNull(),
    buyer: text("buyer", { mode: "json" }).$type<ProDocumentBuyer>().notNull(),
    lines: text("lines", { mode: "json" }).$type<ProDocumentLine[]>().notNull(),
    /** Euros. For a receipt: the cash actually taken, after rounding. */
    total: real("total").notNull(),
    /** Vilnius calendar dates, "YYYY-MM-DD". */
    issueDate: text("issue_date").notNull(),
    /** Pay-by date of an invoice, valid-until date of a quote. */
    dueDate: text("due_date"),
    note: text("note"),
    status: text("status")
      .$type<"issued" | "void">()
      .notNull()
      .default("issued"),
    paidDate: text("paid_date"),
    paidMethod: text("paid_method").$type<"cash" | "transfer">(),
    /** When the customer accepted a quote through the public link. */
    acceptedAt: integer("accepted_at", { mode: "timestamp_ms" }),
    /** Random id of the customer link /d/[token]. */
    publicToken: text("public_token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("pro_documents_number_idx").on(
      table.proId,
      table.kind,
      table.series,
      table.number,
    ),
    index("pro_documents_job_idx").on(table.jobId),
  ],
);

export type ProDocument = typeof proDocuments.$inferSelect;

export const proJournalKinds = ["income", "goods", "other", "taxes"] as const;
export type ProJournalKind = (typeof proJournalKinds)[number];

/**
 * Hand-entered lines of the income and expense journal (pajamų ir išlaidų
 * apskaitos žurnalas). Paid invoices are not stored here: the journal reads
 * them straight from pro_documents, so the two can never disagree.
 */
export const proJournalEntries = sqliteTable(
  "pro_journal_entries",
  {
    id: text("id").primaryKey(),
    proId: text("pro_id")
      .notNull()
      .references(() => pros.id),
    /** Vilnius date the money came in or went out, "YYYY-MM-DD". */
    date: text("date").notNull(),
    /** income, or the expense column: goods (6), other (7), taxes (8). */
    kind: text("kind").$type<ProJournalKind>().notNull(),
    /** Date, name and number of the supporting document, as one text. */
    document: text("document").notNull(),
    content: text("content").notNull(),
    amount: real("amount").notNull(),
    /** Photo of the receipt or invoice, a compressed JPEG data URL. */
    photo: text("photo"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("pro_journal_pro_date_idx").on(table.proId, table.date)],
);

export type ProJournalEntry = typeof proJournalEntries.$inferSelect;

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
  addressStructured: text("address_structured", {
    mode: "json",
  }).$type<AddressStructured | null>(),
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

export const proOfferStatuses = ["sent", "accepted", "declined"] as const;
export type ProOfferStatus = (typeof proOfferStatuses)[number];
/** "retime": the customer asked for another time; the fixer picks again. */
export type CustomerAnswer = "accepted" | "declined" | "retime";

/**
 * A customer's request offered to a signed-up fixer by email. The fixer
 * answers on /p/[token]; the admin then confirms the visit with one of those
 * who said yes.
 */
export const proOffers = sqliteTable(
  "pro_offers",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id")
      .notNull()
      .references(() => requests.id),
    proId: text("pro_id")
      .notNull()
      .references(() => pros.id),
    /** Random id of the fixer's answer link /p/[token]. */
    token: text("token").notNull().unique(),
    status: text("status").$type<ProOfferStatus>().notNull().default("sent"),
    /** False when the email could not be handed to the mail provider. */
    emailed: integer("emailed", { mode: "boolean" }).notNull().default(false),
    /** The fixer's own price for the job, as they typed it when accepting. */
    quote: text("quote"),
    respondedAt: integer("responded_at", { mode: "timestamp_ms" }),
    /** When the customer was shown this fixer's offer; null means not yet. */
    customerSentAt: integer("customer_sent_at", { mode: "timestamp_ms" }),
    /** The visit time the customer was shown, in the customer's language. */
    visitWindow: text("visit_window"),
    /** The customer's answer on their status page. */
    customerAnswer: text("customer_answer").$type<CustomerAnswer>(),
    customerAnsweredAt: integer("customer_answered_at", {
      mode: "timestamp_ms",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("pro_offers_request_pro_idx").on(table.requestId, table.proId),
    index("pro_offers_pro_idx").on(table.proId, table.createdAt),
  ],
);

export type ProOffer = typeof proOffers.$inferSelect;

export const fixerLeadStatuses = ["new", "joined", "stopped"] as const;
export type FixerLeadStatus = (typeof fixerLeadStatuses)[number];

/**
 * A fixer we found ourselves (public business phone) who has not signed up.
 * They only ever hear from us about a real customer job, by SMS. Saying yes
 * to one turns them into a `pros` row; "stop" silences them for good.
 */
export const fixerLeads = sqliteTable("fixer_leads", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** E.164 (+3706XXXXXXX). */
  phone: text("phone").notNull().unique(),
  /** Category ids from the catalog. */
  trades: text("trades", { mode: "json" }).$type<string[]>().notNull(),
  /** When set, only these problem ids are offered (e.g. a locksmith). */
  onlyProblems: text("only_problems", { mode: "json" }).$type<
    string[] | null
  >(),
  source: text("source"),
  status: text("status").$type<FixerLeadStatus>().notNull().default("new"),
  /** Texts in a row with no tap on the link; reset by any answer. */
  unanswered: integer("unanswered").notNull().default(0),
  lastSmsAt: integer("last_sms_at", { mode: "timestamp_ms" }),
  /** When the one-off "join us" text went out; never sent twice. */
  invitedAt: integer("invited_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type FixerLead = typeof fixerLeads.$inferSelect;

/** One request texted to one lead; they answer on /p/[token]. */
export const leadOffers = sqliteTable(
  "lead_offers",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id")
      .notNull()
      .references(() => requests.id),
    leadId: text("lead_id")
      .notNull()
      .references(() => fixerLeads.id),
    token: text("token").notNull().unique(),
    status: text("status").$type<ProOfferStatus>().notNull().default("sent"),
    respondedAt: integer("responded_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("lead_offers_request_lead_idx").on(
      table.requestId,
      table.leadId,
    ),
    index("lead_offers_created_idx").on(table.createdAt),
  ],
);

export type LeadOffer = typeof leadOffers.$inferSelect;

/**
 * One row per text handed to the business phone. Only the time is kept: it
 * exists to count texts against the SIM plan's allowance.
 */
export const smsLog = sqliteTable(
  "sms_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("sms_log_created_idx").on(table.createdAt)],
);

/**
 * Every text the business phone sent for the site and every text it
 * received, so a conversation with a fixer or customer can be read back.
 */
export const smsMessages = sqliteTable(
  "sms_messages",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    direction: text("direction", { enum: ["in", "out"] }).notNull(),
    phone: text("phone").notNull(),
    body: text("body").notNull(),
    /** The id the text has in the phone's queue; null for received texts. */
    gatewayId: text("gateway_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("sms_messages_created_idx").on(table.createdAt),
    index("sms_messages_phone_idx").on(table.phone, table.createdAt),
  ],
);

/**
 * Small durable notes the watchdog keeps between runs: when an alert last
 * went out (so ops are not told the same thing every ten minutes), how many
 * fallback rounds a request has had, when the phone last pinged us.
 */
export const opsMarks = sqliteTable("ops_marks", {
  key: text("key").primaryKey(),
  at: integer("at", { mode: "timestamp_ms" }).notNull(),
  count: integer("count").notNull().default(1),
  note: text("note"),
});

export type OpsMark = typeof opsMarks.$inferSelect;

/**
 * Every phone call the AI assistant answered: who called, what was written
 * down, what the assistant did for them and the whole conversation.
 */
export const calls = sqliteTable(
  "calls",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    caller: text("caller"),
    seconds: integer("seconds").notNull().default(0),
    job: text("job", { mode: "json" }).$type<Record<string, unknown> | null>(),
    actions: text("actions", { mode: "json" })
      .$type<{ kind: string; text: string }[]>()
      .notNull(),
    transcript: text("transcript", { mode: "json" })
      .$type<{ who: string; text: string }[]>()
      .notNull(),
    problem: text("problem"),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("calls_created_idx").on(table.createdAt)],
);

export type Request = typeof requests.$inferSelect;
export type NewRequest = typeof requests.$inferInsert;

export const closeoutOutcomes = [
  "done",
  "fixer_no_show",
  "customer_cancelled",
] as const;
export type CloseoutOutcome = (typeof closeoutOutcomes)[number];
/** How the answer reached us. */
export type CloseoutVia = "link" | "sms" | "dashboard" | "admin";

/**
 * What happened after a confirmed visit, one row per request. The booked
 * fixer is asked once the visit time has passed; their answer closes the
 * request and, when the job was done, the customer is asked for a review.
 */
export const jobCloseouts = sqliteTable("job_closeouts", {
  requestId: text("request_id")
    .primaryKey()
    .references(() => requests.id),
  proId: text("pro_id").references(() => pros.id),
  /** When the fixer was last asked "is the job done?"; null means not yet. */
  askedAt: integer("asked_at", { mode: "timestamp_ms" }),
  askCount: integer("ask_count").notNull().default(0),
  outcome: text("outcome").$type<CloseoutOutcome>(),
  /** Euros the customer paid, as the fixer reported it. */
  finalPrice: real("final_price"),
  via: text("via").$type<CloseoutVia>(),
  answeredAt: integer("answered_at", { mode: "timestamp_ms" }),
  /** When the customer was asked for a review; null means never. */
  reviewAskedAt: integer("review_asked_at", { mode: "timestamp_ms" }),
  /** The customer's own report from the status page: no-show or not done. */
  customerReport: text("customer_report").$type<"no_show" | "not_done">(),
  customerReportAt: integer("customer_report_at", { mode: "timestamp_ms" }),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type JobCloseout = typeof jobCloseouts.$inferSelect;

export type VisitChangeStatus = "asked" | "agreed" | "refused" | "replaced";

/**
 * The booked fixer's wish to move a confirmed visit to another time. The
 * customer agrees or refuses on their status page; until they agree the
 * visit stays where it was.
 */
export const visitChanges = sqliteTable(
  "visit_changes",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id")
      .notNull()
      .references(() => requests.id),
    proId: text("pro_id")
      .notNull()
      .references(() => pros.id),
    /** The new day (YYYY-MM-DD) and arrival hour (HH:MM), Vilnius time. */
    day: text("day").notNull(),
    time: text("time").notNull(),
    status: text("status")
      .$type<VisitChangeStatus>()
      .notNull()
      .default("asked"),
    answeredAt: integer("answered_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("visit_changes_request_idx").on(table.requestId)],
);

export type VisitChange = typeof visitChanges.$inferSelect;

/**
 * A customer's review of a finished job. Only the customer of a request that
 * was closed as done can write one, once, so every review on the site is
 * from a real visit. Nothing is ever written here by us.
 */
export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    requestId: text("request_id")
      .notNull()
      .unique()
      .references(() => requests.id),
    proId: text("pro_id").references(() => pros.id),
    /** 1 to 5 stars. */
    rating: integer("rating").notNull(),
    text: text("text"),
    /** The customer's first name, as shown publicly. */
    authorName: text("author_name").notNull(),
    category: text("category").notNull(),
    locale: text("locale").notNull().default("lt"),
    /** Taken off the public site by the admin (abuse, personal data). */
    hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index("reviews_created_idx").on(table.createdAt)],
);

export type Review = typeof reviews.$inferSelect;
