import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { INQUIRY_STATUSES_LIST, type InquiryStatusValue } from "@/lib/inquiry-status";
import { PROJECT_STATUSES, type ProjectStatusValue } from "@/lib/project-status";

export { PROJECT_STATUSES, type ProjectStatusValue };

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
  /** Set on the first publish; from then on the slug (the public URL) is locked. */
  firstPublishedAt: timestamp("first_published_at", { withTimezone: true }),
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
// Better Auth (Drizzle adapter with `usePlural`). Property names are the ones
// Better Auth expects; the SQL names are ours. Better Auth compares this shape
// with its own when it starts.
// ---------------------------------------------------------------------------

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Admin accounts. Created only by an Owner (or the first-Owner script), never by signing up. */
export const users = pgTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** Lowercase: Better Auth lowercases emails before storing them. */
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Database sessions: deleting a row signs that person out on their next request. */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    /** The value in the signed session cookie. */
    token: text("token").notNull().unique(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

/**
 * Sign-in methods. Each admin has one "credential" account holding their
 * password as a bcrypt hash made by Postgres (pgcrypto, see
 * src/server/auth/password.ts). The token columns are part of Better Auth's
 * table shape and stay empty: there is no social sign-in.
 */
export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    /** For "credential" accounts, the user id. */
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    /** bcrypt hash (`$2a$...`), never the password itself. */
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("accounts_user_id_idx").on(table.userId),
    uniqueIndex("accounts_provider_id_account_id_idx").on(table.providerId, table.accountId),
  ],
);

/** Short-lived values Better Auth may need (part of its table shape; unused for password sign-in). */
export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("verifications_identifier_idx").on(table.identifier)],
);

/** Sign-in attempts per IP and endpoint, so passwords can't be guessed quickly. */
export const rateLimits = pgTable("rate_limits", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  /** Milliseconds since the epoch. */
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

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
    /** Email of the Owner who added this entry; null for the first Owner (created by script). */
    addedBy: text("added_by"),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("admins_email_lowercase", sql`${table.email} = lower(btrim(${table.email}))`)],
);

export type AdminRow = typeof admins.$inferSelect;

// ---------------------------------------------------------------------------
// Contact-form inquiries (ADR 0005).
// ---------------------------------------------------------------------------

export const INQUIRY_STATUSES = INQUIRY_STATUSES_LIST;
export type InquiryStatus = InquiryStatusValue;

export const inquiryStatus = pgEnum("inquiry_status", INQUIRY_STATUSES);

export const inquiries = pgTable(
  "inquiries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestId: uuid("request_id"),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    message: text("message").notNull(),
    status: inquiryStatus("status").notNull().default("new"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
    /** True once the notification email to the company inbox was accepted for delivery. */
    notificationSent: boolean("notification_sent").notNull().default(false),
  },
  (table) => [
    index("inquiries_status_received_at").on(table.status, table.receivedAt.desc()),
    uniqueIndex("inquiries_request_id_unique").on(table.requestId),
  ],
);

export type InquiryRow = typeof inquiries.$inferSelect;

// ---------------------------------------------------------------------------
// Testimonials (ADR 0006): same published / order controls as projects.
// ---------------------------------------------------------------------------

export const testimonials = pgTable(
  "testimonials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quote: text("quote").notNull(),
    author: text("author").notNull(),
    /** e.g. "Bashundhara Residency Owner". */
    role: text("role"),
    published: boolean("published").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // The same person can't have the exact same quote twice (also makes the seed re-runnable).
  (table) => [uniqueIndex("testimonials_author_quote").on(table.author, table.quote)],
);

export type TestimonialRow = typeof testimonials.$inferSelect;

// ---------------------------------------------------------------------------
// Audit log: append-only (a trigger in migration 0005 refuses UPDATE/DELETE).
// ---------------------------------------------------------------------------

export const AUDIT_ACTIONS = ["create", "update", "publish", "unpublish", "reorder", "delete"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const auditAction = pgEnum("audit_action", AUDIT_ACTIONS);

export const AUDIT_ENTITIES = ["project", "testimonial"] as const;
export type AuditEntity = (typeof AUDIT_ENTITIES)[number];
export const auditEntity = pgEnum("audit_entity", AUDIT_ENTITIES);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    actorEmail: text("actor_email").notNull(),
    action: auditAction("action").notNull(),
    entityType: auditEntity("entity_type").notNull(),
    /** Null for actions on the whole list, such as reordering. */
    entityId: uuid("entity_id"),
    /** The entity's title at the time, so entries stay readable after a delete. */
    entityLabel: text("entity_label").notNull(),
    /** For updates: the fields that changed. */
    changedFields: text("changed_fields").array(),
  },
  (table) => [index("audit_log_at").on(table.at.desc())],
);

export type AuditRow = typeof auditLog.$inferSelect;
