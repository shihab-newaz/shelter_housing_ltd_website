import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { Database } from "@/server/db";
import { projectImages, projects, type ProjectRow, type ProjectStatusValue } from "@/server/db/schema";

export interface ProjectsDeps {
  db: Database;
}

export interface PublicProjectImage {
  key: string;
  alt: string;
}

/** A published project as the public site sees it. */
export interface PublicProject {
  id: string;
  slug: string;
  title: string;
  location: string;
  status: ProjectStatusValue;
  featured: boolean;
  landArea: string | null;
  buildingHeight: string | null;
  floors: string | null;
  flatSizes: string[];
  units: number | null;
  completionDate: string | null;
  elevator: string | null;
  parking: string | null;
  fullAddress: string | null;
  brochureKey: string | null;
  /** ISO time of the last edit; the cache stores dates as strings, so it is one from the start. */
  updatedAt: string;
  /** Cover first, then gallery order. Empty when the project has no photos yet. */
  images: PublicProjectImage[];
}

/**
 * Published projects for the public site: featured first, then by the
 * admin-chosen sort order. Drafts are never returned.
 */
export async function listPublishedProjects(
  { db }: ProjectsDeps,
  filter: { status?: ProjectStatusValue } = {},
): Promise<PublicProject[]> {
  const rows = await db
    .select()
    .from(projects)
    .where(
      and(eq(projects.published, true), filter.status ? eq(projects.status, filter.status) : undefined),
    )
    .orderBy(desc(projects.featured), asc(projects.sortOrder), asc(projects.title));

  return withImages(db, rows);
}

/** A single published project by slug, or null for unknown slugs and drafts. */
export async function getPublishedProjectBySlug(
  { db }: ProjectsDeps,
  slug: string,
): Promise<PublicProject | null> {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.slug, slug), eq(projects.published, true)))
    .limit(1);

  const [project] = await withImages(db, rows);
  return project ?? null;
}

async function withImages(db: Database, rows: ProjectRow[]): Promise<PublicProject[]> {
  if (rows.length === 0) return [];

  const images = await db
    .select()
    .from(projectImages)
    .where(
      inArray(
        projectImages.projectId,
        rows.map((row) => row.id),
      ),
    )
    .orderBy(desc(projectImages.isCover), asc(projectImages.sortOrder));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    location: row.location,
    status: row.status,
    featured: row.featured,
    landArea: row.landArea,
    buildingHeight: row.buildingHeight,
    floors: row.floors,
    flatSizes: row.flatSizes,
    units: row.units,
    completionDate: row.completionDate,
    elevator: row.elevator,
    parking: row.parking,
    fullAddress: row.fullAddress,
    brochureKey: row.brochureKey,
    updatedAt: row.updatedAt.toISOString(),
    images: images
      .filter((image) => image.projectId === row.id)
      .map((image) => ({ key: image.key, alt: image.alt })),
  }));
}
