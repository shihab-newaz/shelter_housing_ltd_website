import { eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { projectImages, projects, type NewProjectRow } from "@/server/db/schema";
import { contentTypeFor } from "@/lib/media";
import { slugify } from "@/lib/slug";
import type { Project } from "@/types/project";

/** A hardcoded project from before the database: assets are repo-relative file paths. */
export type SeedProject = Omit<Project, "image" | "brochureUrl" | "slug"> & {
  imageFile?: string;
  brochureFile?: string;
};

export interface SeedDeps {
  db: Database;
  /** Stores a local file in R2 under `key`. Must be safe to call again with the same key. */
  upload: (key: string, filePath: string, contentType: string) => Promise<void>;
}

export interface SeededProject {
  slug: string;
  title: string;
  imageKey: string | null;
  brochureKey: string | null;
}

/**
 * Upserts the given projects (matched by slug, derived from the title) as
 * published, keeping their original order, and uploads their assets.
 * Running it again updates the same rows instead of adding duplicates.
 */
export async function seedProjects(deps: SeedDeps, items: SeedProject[]): Promise<SeededProject[]> {
  const usedSlugs = new Set<string>();
  const seeded: SeededProject[] = [];

  for (const [index, item] of items.entries()) {
    const slug = uniqueSlug(slugify(item.title), usedSlugs);
    const imageKey = item.imageFile ? assetKey(slug, item.imageFile) : null;
    const brochureKey = item.brochureFile ? assetKey(slug, item.brochureFile) : null;

    if (item.imageFile) await deps.upload(imageKey, item.imageFile, contentTypeFor(item.imageFile));
    if (item.brochureFile) await deps.upload(brochureKey, item.brochureFile, contentTypeFor(item.brochureFile));

    const values: NewProjectRow = {
      slug,
      title: item.title,
      location: item.location,
      status: item.status,
      published: true,
      featured: false,
      sortOrder: index,
      landArea: item.landArea ?? null,
      buildingHeight: item.buildingHeight ?? null,
      floors: item.details?.floors ?? null,
      flatSizes: item.flatSizes ?? [],
      units: item.units ?? null,
      completionDate: item.completionDate ?? null,
      elevator: item.details?.elevator ?? null,
      parking: item.details?.parking ?? null,
      fullAddress: item.details?.fullAddress ?? null,
      brochureKey,
    };
    const { slug: _slug, ...updatable } = values;

    const [row] = await deps.db
      .insert(projects)
      .values(values)
      .onConflictDoUpdate({ target: projects.slug, set: { ...updatable, updatedAt: new Date() } })
      .returning({ id: projects.id });

    await deps.db.delete(projectImages).where(eq(projectImages.projectId, row.id));
    if (imageKey) {
      await deps.db
        .insert(projectImages)
        .values({ projectId: row.id, key: imageKey, alt: item.title, sortOrder: 0, isCover: true });
    }

    seeded.push({ slug, title: item.title, imageKey, brochureKey });
  }

  return seeded;
}

function uniqueSlug(base: string, used: Set<string>): string {
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  used.add(slug);
  return slug;
}

function assetKey(slug: string, filePath: string): string {
  const fileName = filePath.split(/[\\/]/).pop() ?? filePath;
  return `projects/${slug}/${fileName}`;
}
