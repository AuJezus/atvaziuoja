import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const requestStatuses = [
  "new",
  "reviewing",
  "confirmed",
  "done",
  "cancelled",
] as const;

export type RequestStatus = (typeof requestStatuses)[number];

export const requests = sqliteTable("requests", {
  id: text("id").primaryKey(),
  publicCode: text("public_code").notNull().unique(),
  category: text("category").notNull(),
  problems: text("problems", { mode: "json" }).$type<string[]>().notNull(),
  description: text("description"),
  urgency: text("urgency").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull().default("Vilnius"),
  preferredDate: text("preferred_date"),
  preferredTimeWindow: text("preferred_time_window"),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  note: text("note"),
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
