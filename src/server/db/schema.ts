import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  pgEnum,
  pgTable,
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
