import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const PROJECT_STATUSES = ["ongoing", "completed", "upcoming"] as const;
export type ProjectStatusValue = (typeof PROJECT_STATUSES)[number];

export const projectStatus = pgEnum("project_status", PROJECT_STATUSES);

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  location: text("location").notNull(),
  status: projectStatus("status").notNull(),
  published: boolean("published").notNull().default(false),
  featured: boolean("featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  landArea: text("land_area"),
  buildingHeight: text("building_height"),
  floors: text("floors"),
  flatSizes: text("flat_sizes").array().notNull().default(sql`'{}'::text[]`),
  units: integer("units"),
  /** Free text, e.g. "December 2027" or "2024". */
  completionDate: text("completion_date"),
  /** Free text; the admin form suggests the old enum values. */
  elevator: text("elevator"),
  parking: text("parking"),
  fullAddress: text("full_address"),
  /** R2 object key of the brochure PDF. */
  brochureKey: text("brochure_key"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const projectImages = pgTable(
  "project_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** R2 object key. Keys are never reused, so media can be cached forever. */
    key: text("key").notNull(),
    alt: text("alt").notNull().default(""),
    sortOrder: integer("sort_order").notNull().default(0),
    isCover: boolean("is_cover").notNull().default(false),
  },
  (table) => [
    // At most one cover image per project.
    uniqueIndex("project_images_one_cover_per_project")
      .on(table.projectId)
      .where(sql`${table.isCover}`),
  ],
);

export type ProjectRow = typeof projects.$inferSelect;
export type NewProjectRow = typeof projects.$inferInsert;
export type ProjectImageRow = typeof projectImages.$inferSelect;

// ---------------------------------------------------------------------------
// Auth.js (Drizzle adapter). Column keys must match what the adapter expects;
// the SQL names are ours.
// ---------------------------------------------------------------------------

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date", withTimezone: true }),
  image: text("image"),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    // We store no provider tokens (see the Google provider's `account` option),
    // but the adapter's table shape includes these columns.
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (table) => [primaryKey({ columns: [table.provider, table.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date", withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

// ---------------------------------------------------------------------------
// Admin allowlist: who may sign in, and with which role.
// ---------------------------------------------------------------------------

export const ADMIN_ROLES = ["owner", "admin"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const adminRole = pgEnum("admin_role", ADMIN_ROLES);

export const admins = pgTable(
  "admins",
  {
    /** Always stored lowercase and trimmed. */
    email: text("email").primaryKey(),
    role: adminRole("role").notNull(),
    /** Email of the Owner who added this entry; null for the bootstrap Owner. */
    addedBy: text("added_by"),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("admins_email_lowercase", sql`${table.email} = lower(btrim(${table.email}))`)],
);

export type AdminRow = typeof admins.$inferSelect;

// ---------------------------------------------------------------------------
// Contact-form inquiries (ADR 0005).
// ---------------------------------------------------------------------------

export const INQUIRY_STATUSES = ["new", "contacted", "closed"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const inquiryStatus = pgEnum("inquiry_status", INQUIRY_STATUSES);

export const inquiries = pgTable(
  "inquiries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    message: text("message").notNull(),
    status: inquiryStatus("status").notNull().default("new"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
    /** True once the notification email to the company inbox was accepted for delivery. */
    notificationSent: boolean("notification_sent").notNull().default(false),
  },
  (table) => [index("inquiries_status_received_at").on(table.status, table.receivedAt.desc())],
);

export type InquiryRow = typeof inquiries.$inferSelect;
