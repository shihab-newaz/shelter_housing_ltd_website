import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { fieldErrorsFrom, reorderSchema } from "@/lib/project-form";
import { requireActor, type Actor } from "@/server/auth/actor";
import { projectTags } from "@/server/cache-tags";
import type { Database } from "@/server/db";
import { atomic } from "@/server/db/atomic";
import { projectImages, projects, type ProjectRow } from "@/server/db/schema";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import { deleteQuietly } from "@/server/storage";
import { auditInsert } from "./audit";
import { loadProject, type ProjectAdminDeps } from "./project-admin";
import { storeUpload, type UploadedFile } from "./uploads";

/**
 * A project's photo gallery and brochure. Files go to R2 first; the database
 * change and its audit entry then commit together. Files a change leaves
 * unused are deleted from R2 afterwards, on a best-effort basis.
 *
 * Every project with photos has exactly one cover: the first photo becomes the
 * cover, and removing the cover passes it to the next photo in order.
 */

export interface AdminProjectImage {
  id: string;
  key: string;
  alt: string;
  sortOrder: number;
  isCover: boolean;
}

export async function listProjectImages(
  { db }: Pick<ProjectAdminDeps, "db">,
  actor: Actor | null,
  projectId: string,
): Promise<AdminProjectImage[]> {
  requireActor(actor);
  await loadProject(db, projectId);
  return imagesOf(db, projectId);
}

/** Stores a photo and adds it to the end of the gallery. */
export async function addProjectImage(
  deps: ProjectAdminDeps,
  actor: Actor | null,
  projectId: string,
  file: UploadedFile,
): Promise<AdminProjectImage> {
  const who = requireActor(actor);
  const project = await loadProject(deps.db, projectId);
  const key = await storeUpload(deps.storage, "image", projectId, file);

  const id = crypto.randomUUID();
  const inProject = eq(projectImages.projectId, projectId);
  try {
    await atomic(deps.db, (q) => [
      q.insert(projectImages).values({
        id,
        projectId,
        key,
        alt: project.title,
        sortOrder: sql`(select coalesce(max(${projectImages.sortOrder}), -1) + 1 from ${projectImages} where ${inProject})`,
        isCover: sql`not exists (select 1 from ${projectImages} where ${inProject} and ${projectImages.isCover})`,
      }),
      touch(q, projectId),
      audit(q, who, project, "images"),
    ]);
  } catch (error) {
    // Nothing points at the file: don't leave it behind.
    await deleteQuietly(deps.storage, [key], deps.log);
    throw error;
  }

  await revalidate(deps, project);
  const [image] = (await imagesOf(deps.db, projectId)).filter((row) => row.id === id);
  return image;
}

/** `ids` must list every photo of the project exactly once, in the new order. */
export async function reorderProjectImages(
  deps: ProjectAdminDeps,
  actor: Actor | null,
  projectId: string,
  input: unknown,
): Promise<void> {
  const who = requireActor(actor);
  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsFrom(parsed.error.issues));
  const ids = parsed.data.ids as string[];
  const project = await loadProject(deps.db, projectId);

  const known = new Set((await imagesOf(deps.db, projectId)).map((image) => image.id));
  if (new Set(ids).size !== ids.length || ids.length !== known.size || ids.some((id) => !known.has(id))) {
    throw new ConflictError("The photos changed while you were reordering. Reload the page and try again.");
  }
  if (ids.length === 0) return;

  const position = sql.join(
    ids.map((id, index) => sql`when ${id}::uuid then ${index}::int`),
    sql` `,
  );
  await atomic(deps.db, (q) => [
    q
      .update(projectImages)
      .set({ sortOrder: sql`case ${projectImages.id} ${position} end` })
      .where(and(eq(projectImages.projectId, projectId), inArray(projectImages.id, ids))),
    touch(q, projectId),
    audit(q, who, project, "images"),
  ]);
  await revalidate(deps, project);
}

export async function setProjectCover(
  deps: ProjectAdminDeps,
  actor: Actor | null,
  projectId: string,
  imageId: string,
): Promise<void> {
  const who = requireActor(actor);
  const project = await loadProject(deps.db, projectId);
  const image = await findImage(deps.db, projectId, imageId);
  if (image.isCover) return;

  const inProject = eq(projectImages.projectId, projectId);
  await atomic(deps.db, (q) => [
    // Two statements, so the one-cover-per-project index never sees two covers.
    q.update(projectImages).set({ isCover: false }).where(and(inProject, eq(projectImages.isCover, true))),
    q.update(projectImages).set({ isCover: true }).where(eq(projectImages.id, imageId)),
    touch(q, projectId),
    audit(q, who, project, "cover"),
  ]);
  await revalidate(deps, project);
}

export async function removeProjectImage(
  deps: ProjectAdminDeps,
  actor: Actor | null,
  projectId: string,
  imageId: string,
): Promise<void> {
  const who = requireActor(actor);
  const project = await loadProject(deps.db, projectId);
  const image = await findImage(deps.db, projectId, imageId);

  const inProject = eq(projectImages.projectId, projectId);
  await atomic(deps.db, (q) => [
    q.delete(projectImages).where(eq(projectImages.id, imageId)),
    // If that was the cover, the first remaining photo takes over.
    q
      .update(projectImages)
      .set({ isCover: true })
      .where(
        and(
          eq(
            projectImages.id,
            sql`(select ${projectImages.id} from ${projectImages} where ${inProject} order by ${projectImages.sortOrder}, ${projectImages.id} limit 1)`,
          ),
          sql`not exists (select 1 from ${projectImages} where ${inProject} and ${projectImages.isCover})`,
        ),
      ),
    touch(q, projectId),
    audit(q, who, project, "images"),
  ]);
  await deleteQuietly(deps.storage, [image.key], deps.log);
  await revalidate(deps, project);
}

/** Stores a brochure PDF, replacing (and then deleting) any previous one. */
export async function setProjectBrochure(
  deps: ProjectAdminDeps,
  actor: Actor | null,
  projectId: string,
  file: UploadedFile,
): Promise<{ brochureKey: string }> {
  const who = requireActor(actor);
  const project = await loadProject(deps.db, projectId);
  const key = await storeUpload(deps.storage, "brochure", projectId, file);

  try {
    await atomic(deps.db, (q) => [
      q.update(projects).set({ brochureKey: key, updatedAt: sql`now()` }).where(eq(projects.id, projectId)),
      audit(q, who, project, "brochure"),
    ]);
  } catch (error) {
    await deleteQuietly(deps.storage, [key], deps.log);
    throw error;
  }
  await deleteQuietly(deps.storage, [project.brochureKey], deps.log);
  await revalidate(deps, project);
  return { brochureKey: key };
}

export async function removeProjectBrochure(deps: ProjectAdminDeps, actor: Actor | null, projectId: string): Promise<void> {
  const who = requireActor(actor);
  const project = await loadProject(deps.db, projectId);
  if (!project.brochureKey) return;

  await atomic(deps.db, (q) => [
    q.update(projects).set({ brochureKey: null, updatedAt: sql`now()` }).where(eq(projects.id, projectId)),
    audit(q, who, project, "brochure"),
  ]);
  await deleteQuietly(deps.storage, [project.brochureKey], deps.log);
  await revalidate(deps, project);
}

async function imagesOf(db: Database, projectId: string): Promise<AdminProjectImage[]> {
  return db
    .select({
      id: projectImages.id,
      key: projectImages.key,
      alt: projectImages.alt,
      sortOrder: projectImages.sortOrder,
      isCover: projectImages.isCover,
    })
    .from(projectImages)
    .where(eq(projectImages.projectId, projectId))
    .orderBy(asc(projectImages.sortOrder), asc(projectImages.id));
}

async function findImage(db: Database, projectId: string, imageId: string): Promise<AdminProjectImage> {
  const image = /^[0-9a-f-]{36}$/i.test(imageId)
    ? (await imagesOf(db, projectId)).find((row) => row.id === imageId)
    : undefined;
  if (!image) throw new NotFoundError("That photo doesn't exist. It may have been removed.");
  return image;
}

function touch(q: Database, projectId: string) {
  return q.update(projects).set({ updatedAt: sql`now()` }).where(eq(projects.id, projectId));
}

function audit(q: Database, who: Actor, project: ProjectRow, field: "images" | "cover" | "brochure") {
  return auditInsert(q, who, {
    action: "update",
    entityType: "project",
    entityId: project.id,
    entityLabel: project.title,
    changedFields: [field],
  });
}

async function revalidate(deps: ProjectAdminDeps, project: ProjectRow) {
  if (project.published) await deps.revalidate([projectTags.all, projectTags.one(project.slug)]);
}
