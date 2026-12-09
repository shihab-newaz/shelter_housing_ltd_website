import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { featuredSchema, fieldErrorsFrom, projectInputSchema, reorderSchema, type ProjectInput } from "@/lib/project-form";
import { slugify } from "@/lib/slug";
import { requireActor, type Actor } from "@/server/auth/actor";
import { projectTags } from "@/server/cache-tags";
import type { Database } from "@/server/db";
import { atomic, isUniqueViolation } from "@/server/db/atomic";
import { projectImages, projects, type ProjectRow, type ProjectStatusValue } from "@/server/db/schema";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import { deleteQuietly, type ErrorLogger, type MediaStorage } from "@/server/storage";
import { auditInsert } from "./audit";

export interface ProjectAdminDeps {
  db: Database;
  /** Expires public cache tags (revalidateTag in the app, a spy in tests). */
  revalidate(tags: string[]): void | Promise<void>;
  /** Project photos and brochures (R2). */
  storage: MediaStorage;
  /** For failures that must not fail the request, such as a storage delete. */
  log: ErrorLogger;
}

export interface AdminProjectSummary {
  id: string;
  slug: string;
  title: string;
  location: string;
  status: ProjectStatusValue;
  published: boolean;
  featured: boolean;
  sortOrder: number;
  updatedAt: Date;
  coverKey: string | null;
}

export interface AdminProject extends ProjectRow {
  /** True once the project has ever been published: its URL may be shared or indexed. */
  slugLocked: boolean;
}

/** Fields the form edits, in the order they are compared for the audit log. */
const EDITABLE_FIELDS = [
  "title",
  "slug",
  "location",
  "status",
  "featured",
  "landArea",
  "buildingHeight",
  "floors",
  "units",
  "completionDate",
  "elevator",
  "parking",
  "fullAddress",
  "flatSizes",
] as const satisfies readonly (keyof ProjectInput & keyof ProjectRow)[];

const SLUG_TAKEN = "Another project already uses this URL. Choose a different one.";
const SLUG_LOCKED = "The URL can't change once the project has been published.";

export async function listAllProjects({ db }: Pick<ProjectAdminDeps, "db">, actor: Actor | null): Promise<AdminProjectSummary[]> {
  requireActor(actor);
  const rows = await db
    .select({
      id: projects.id,
      slug: projects.slug,
      title: projects.title,
      location: projects.location,
      status: projects.status,
      published: projects.published,
      featured: projects.featured,
      sortOrder: projects.sortOrder,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .orderBy(asc(projects.sortOrder), asc(projects.title));
  if (rows.length === 0) return [];

  const covers = await db
    .select({ projectId: projectImages.projectId, key: projectImages.key })
    .from(projectImages)
    .where(and(eq(projectImages.isCover, true), inArray(projectImages.projectId, rows.map((row) => row.id))));
  const coverByProject = new Map(covers.map((cover) => [cover.projectId, cover.key]));

  return rows.map((row) => ({ ...row, coverKey: coverByProject.get(row.id) ?? null }));
}

export async function getProjectForEdit(
  { db }: Pick<ProjectAdminDeps, "db">,
  actor: Actor | null,
  id: string,
): Promise<AdminProject> {
  requireActor(actor);
  const row = await load(db, id);
  return { ...row, slugLocked: row.firstPublishedAt !== null };
}

/** Creates a draft at the end of the list. The slug comes from the title unless one is given. */
export async function createProject(
  { db }: ProjectAdminDeps,
  actor: Actor | null,
  input: unknown,
): Promise<{ id: string; slug: string }> {
  const who = requireActor(actor);
  const data = parse(input);
  const slug = data.slug ?? slugify(data.title);
  if (!slug) throw new ValidationError({ slug: "The title has no letters or numbers: enter a URL slug." });

  const id = crypto.randomUUID();
  try {
    await atomic(db, (q) => [
      q.insert(projects).values({
        ...pick(data),
        id,
        slug,
        published: false,
        sortOrder: sql`(select coalesce(max(${projects.sortOrder}), -1) + 1 from ${projects})`,
      }),
      auditInsert(q, who, { action: "create", entityType: "project", entityId: id, entityLabel: data.title }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new ValidationError({ slug: SLUG_TAKEN });
    throw error;
  }
  return { id, slug };
}

/** Saves the form. Only changed fields are written and recorded. */
export async function updateProject(
  deps: ProjectAdminDeps,
  actor: Actor | null,
  id: string,
  input: unknown,
): Promise<{ id: string; slug: string }> {
  const who = requireActor(actor);
  const existing = await load(deps.db, id);
  const data = parse(input);
  const next = { ...pick(data), slug: data.slug ?? existing.slug };

  if (next.slug !== existing.slug && existing.firstPublishedAt) throw new ValidationError({ slug: SLUG_LOCKED });

  const changed = EDITABLE_FIELDS.filter((field) => !sameValue(existing[field], next[field]));
  if (changed.length === 0) return { id, slug: existing.slug };

  const values = Object.fromEntries(changed.map((field) => [field, next[field]]));
  try {
    await atomic(deps.db, (q) => [
      q.update(projects).set({ ...values, updatedAt: sql`now()` }).where(eq(projects.id, id)),
      auditInsert(q, who, {
        action: "update",
        entityType: "project",
        entityId: id,
        entityLabel: next.title,
        changedFields: [...changed],
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new ValidationError({ slug: SLUG_TAKEN });
    throw error;
  }

  if (existing.published) await deps.revalidate([projectTags.all, projectTags.one(existing.slug)]);
  return { id, slug: next.slug };
}

export async function publishProject(deps: ProjectAdminDeps, actor: Actor | null, id: string): Promise<void> {
  await setPublished(deps, actor, id, true);
}

export async function unpublishProject(deps: ProjectAdminDeps, actor: Actor | null, id: string): Promise<void> {
  await setPublished(deps, actor, id, false);
}

async function setPublished(deps: ProjectAdminDeps, actor: Actor | null, id: string, published: boolean) {
  const who = requireActor(actor);
  const existing = await load(deps.db, id);
  if (existing.published === published) return;

  await atomic(deps.db, (q) => [
    q
      .update(projects)
      .set({
        published,
        firstPublishedAt: published ? sql`coalesce(${projects.firstPublishedAt}, now())` : undefined,
        updatedAt: sql`now()`,
      })
      .where(eq(projects.id, id)),
    auditInsert(q, who, {
      action: published ? "publish" : "unpublish",
      entityType: "project",
      entityId: id,
      entityLabel: existing.title,
    }),
  ]);
  await deps.revalidate([projectTags.all, projectTags.one(existing.slug)]);
}

export async function setFeatured(deps: ProjectAdminDeps, actor: Actor | null, id: string, input: unknown): Promise<void> {
  const who = requireActor(actor);
  const parsed = featuredSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsFrom(parsed.error.issues));
  const featured = parsed.data.featured as boolean;
  const existing = await load(deps.db, id);
  if (existing.featured === featured) return;

  await atomic(deps.db, (q) => [
    q.update(projects).set({ featured, updatedAt: sql`now()` }).where(eq(projects.id, id)),
    auditInsert(q, who, {
      action: "update",
      entityType: "project",
      entityId: id,
      entityLabel: existing.title,
      changedFields: ["featured"],
    }),
  ]);
  if (existing.published) await deps.revalidate([projectTags.all, projectTags.one(existing.slug)]);
}

/** Sets the display order. `ids` must list every project exactly once, in the new order. */
export async function reorderProjects(deps: ProjectAdminDeps, actor: Actor | null, input: unknown): Promise<void> {
  const who = requireActor(actor);
  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsFrom(parsed.error.issues));
  const ids = parsed.data.ids as string[];

  const current = await deps.db.select({ id: projects.id }).from(projects);
  const known = new Set(current.map((row) => row.id));
  if (new Set(ids).size !== ids.length || ids.length !== known.size || ids.some((id) => !known.has(id))) {
    throw new ConflictError("The project list changed while you were reordering. Reload the page and try again.");
  }

  const position = sql.join(
    ids.map((id, index) => sql`when ${id}::uuid then ${index}::int`),
    sql` `,
  );
  await atomic(deps.db, (q) => [
    q
      .update(projects)
      .set({ sortOrder: sql`case ${projects.id} ${position} end` })
      .where(inArray(projects.id, ids)),
    auditInsert(q, who, { action: "reorder", entityType: "project", entityId: null, entityLabel: "Project order" }),
  ]);
  await deps.revalidate([projectTags.all]);
}

/** Deletes a project and its image rows, then (best effort) its photos and brochure in R2. */
export async function deleteProject(deps: ProjectAdminDeps, actor: Actor | null, id: string): Promise<void> {
  const who = requireActor(actor);
  const existing = await load(deps.db, id);
  const images = await deps.db.select({ key: projectImages.key }).from(projectImages).where(eq(projectImages.projectId, id));

  await atomic(deps.db, (q) => [
    q.delete(projects).where(eq(projects.id, id)),
    auditInsert(q, who, { action: "delete", entityType: "project", entityId: id, entityLabel: existing.title }),
  ]);
  await deleteQuietly(deps.storage, [...images.map((image) => image.key), existing.brochureKey], deps.log);
  if (existing.published) await deps.revalidate([projectTags.all, projectTags.one(existing.slug)]);
}

/** A project by id; NotFound for unknown or malformed ids. */
export async function loadProject(db: Database, id: string): Promise<ProjectRow> {
  return load(db, id);
}

async function load(db: Database, id: string): Promise<ProjectRow> {
  const rows = /^[0-9a-f-]{36}$/i.test(id) ? await db.select().from(projects).where(eq(projects.id, id)).limit(1) : [];
  if (!rows[0]) throw new NotFoundError("That project doesn't exist. It may have been deleted.");
  return rows[0];
}

function parse(input: unknown): ProjectInput {
  const parsed = projectInputSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsFrom(parsed.error.issues));
  return parsed.data as ProjectInput;
}

/** The editable columns from validated input (slug handled by the caller). */
function pick(data: ProjectInput) {
  const { slug: _slug, ...rest } = data;
  void _slug;
  return rest;
}

function sameValue(a: unknown, b: unknown): boolean {
  return Array.isArray(a) || Array.isArray(b) ? JSON.stringify(a) === JSON.stringify(b) : (a ?? null) === (b ?? null);
}
