import { beforeEach, describe, expect, it } from "vitest";
import type { Database } from "@/server/db";
import { projectImages, projects, type NewProjectRow } from "@/server/db/schema";
import { createTestDb } from "@/server/testing/db";
import { getPublishedProjectBySlug, listPublishedProjects } from "./projects";

let db: Database;

beforeEach(async () => {
  db = await createTestDb();
});

async function addProject(overrides: Partial<NewProjectRow> & { slug: string }) {
  const [row] = await db
    .insert(projects)
    .values({ title: overrides.slug, location: "Dhaka", status: "completed", published: true, ...overrides })
    .returning();
  return row;
}

describe("listPublishedProjects", () => {
  it("never returns drafts", async () => {
    await addProject({ slug: "live" });
    await addProject({ slug: "draft", published: false });

    const result = await listPublishedProjects({ db });

    expect(result.map((p) => p.slug)).toEqual(["live"]);
  });

  it("puts featured projects first, then follows the admin sort order", async () => {
    await addProject({ slug: "third", sortOrder: 3 });
    await addProject({ slug: "first", sortOrder: 1 });
    await addProject({ slug: "featured-late", sortOrder: 9, featured: true });
    await addProject({ slug: "second", sortOrder: 2 });

    const result = await listPublishedProjects({ db });

    expect(result.map((p) => p.slug)).toEqual(["featured-late", "first", "second", "third"]);
  });

  it("filters by status", async () => {
    await addProject({ slug: "a", status: "ongoing" });
    await addProject({ slug: "b", status: "completed" });
    await addProject({ slug: "c", status: "ongoing", published: false });

    const result = await listPublishedProjects({ db }, { status: "ongoing" });

    expect(result.map((p) => p.slug)).toEqual(["a"]);
  });

  it("returns each project's images with the cover first, then gallery order", async () => {
    const project = await addProject({ slug: "gallery" });
    const other = await addProject({ slug: "other" });
    await db.insert(projectImages).values([
      { projectId: project.id, key: "g/2.webp", sortOrder: 2 },
      { projectId: project.id, key: "g/cover.webp", sortOrder: 5, isCover: true, alt: "Front" },
      { projectId: project.id, key: "g/1.webp", sortOrder: 1 },
      { projectId: other.id, key: "o/1.webp" },
    ]);

    const [gallery, plain] = await listPublishedProjects({ db });

    expect(gallery.images).toEqual([
      { key: "g/cover.webp", alt: "Front" },
      { key: "g/1.webp", alt: "" },
      { key: "g/2.webp", alt: "" },
    ]);
    expect(plain.images.map((i) => i.key)).toEqual(["o/1.webp"]);
  });

  it("returns an empty list when nothing is published", async () => {
    await addProject({ slug: "draft", published: false });

    expect(await listPublishedProjects({ db })).toEqual([]);
  });
});

describe("getPublishedProjectBySlug", () => {
  it("returns the published project with its details", async () => {
    await addProject({
      slug: "shelter-valencia",
      title: "Shelter Valencia",
      flatSizes: ["Type-A 1700 sft", "Type-B 2300 sft"],
      elevator: "2 Nos",
    });

    const project = await getPublishedProjectBySlug({ db }, "shelter-valencia");

    expect(project).toMatchObject({
      title: "Shelter Valencia",
      flatSizes: ["Type-A 1700 sft", "Type-B 2300 sft"],
      elevator: "2 Nos",
      images: [],
    });
  });

  it("returns null for drafts and unknown slugs", async () => {
    await addProject({ slug: "draft", published: false });

    expect(await getPublishedProjectBySlug({ db }, "draft")).toBeNull();
    expect(await getPublishedProjectBySlug({ db }, "missing")).toBeNull();
  });
});

describe("project images", () => {
  it("allow only one cover per project", async () => {
    const project = await addProject({ slug: "p" });
    await db.insert(projectImages).values({ projectId: project.id, key: "a", isCover: true });

    await expect(
      db.insert(projectImages).values({ projectId: project.id, key: "b", isCover: true }),
    ).rejects.toThrow();
  });
});
