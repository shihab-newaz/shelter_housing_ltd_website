import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import type { Actor } from "@/server/auth/actor";
import type { Database } from "@/server/db";
import { auditLog, projectImages, projects } from "@/server/db/schema";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { createTestDb } from "@/server/testing/db";
import { FakeStorage } from "@/server/testing/storage";
import { listAudit } from "./audit";
import {
  createProject,
  deleteProject,
  getProjectForEdit,
  listAllProjects,
  publishProject,
  reorderProjects,
  setFeatured,
  unpublishProject,
  updateProject,
  type ProjectAdminDeps,
} from "./project-admin";
import { getPublishedProjectBySlug } from "./projects";

const rahim: Actor = { email: "Rahim@Example.com", role: "admin" };

const form = {
  title: "Shelter Lake View",
  location: "Gulshan, Dhaka",
  status: "upcoming",
  landArea: "10 Katha",
  flatSizes: [" 1,450 sq ft ", "1,800 sq ft"],
  units: 18,
  elevator: "Korean Lift",
  parking: "",
};

let db: Database;
let revalidate: ReturnType<typeof vi.fn<(tags: string[]) => void>>;
let deps: ProjectAdminDeps;
let storage: FakeStorage;
let log: ReturnType<typeof vi.fn<(message: string, error: unknown) => void>>;

beforeEach(async () => {
  db = await createTestDb();
  revalidate = vi.fn<(tags: string[]) => void>();
  storage = new FakeStorage();
  log = vi.fn<(message: string, error: unknown) => void>();
  deps = { db, revalidate, storage, log };
});

const audit = () => db.select().from(auditLog).orderBy(auditLog.at);

describe("createProject", () => {
  it("creates a draft with a slug from the title, at the end of the list", async () => {
    await db.insert(projects).values({ slug: "existing", title: "Existing", location: "Dhaka", status: "completed", sortOrder: 4 });

    const { id, slug } = await createProject(deps, rahim, form);

    expect(slug).toBe("shelter-lake-view");
    const project = await getProjectForEdit(deps, rahim, id);
    expect(project).toMatchObject({
      title: "Shelter Lake View",
      published: false,
      sortOrder: 5,
      flatSizes: ["1,450 sq ft", "1,800 sq ft"],
      parking: null,
      slugLocked: false,
    });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("uses a given slug, and rejects one that is taken", async () => {
    await createProject(deps, rahim, { ...form, slug: "Lake-View" });
    expect((await listAllProjects(deps, rahim))[0].slug).toBe("lake-view");

    const error = await createProject(deps, rahim, { ...form, title: "Other", slug: "lake-view" }).catch((e) => e);
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.fieldErrors.slug).toMatch(/already uses this URL/);
  });

  it("rejects a taken slug generated from the title", async () => {
    await createProject(deps, rahim, form);

    await expect(createProject(deps, rahim, form)).rejects.toBeInstanceOf(ValidationError);
    expect(await listAllProjects(deps, rahim)).toHaveLength(1);
    expect(await audit()).toHaveLength(1);
  });

  it("returns field errors for invalid input", async () => {
    const error = await createProject(deps, rahim, { title: "", location: "", status: "sold", slug: "Bad Slug!", units: 1.5 }).catch(
      (e) => e,
    );

    expect(error.fieldErrors).toMatchObject({
      title: "Title is required",
      location: "Location is required",
      status: "Choose a status",
      slug: "Use lowercase letters, numbers and single hyphens",
      units: "Enter a whole number",
    });
  });

  it("writes one audit entry with the actor, action and entity", async () => {
    const { id } = await createProject(deps, rahim, form);

    expect(await audit()).toMatchObject([
      { actorEmail: "rahim@example.com", action: "create", entityType: "project", entityId: id, entityLabel: "Shelter Lake View" },
    ]);
  });
});

describe("updateProject", () => {
  it("saves changes, records the changed fields, and lets drafts change their slug", async () => {
    const { id } = await createProject(deps, rahim, form);

    const result = await updateProject(deps, rahim, id, { ...form, title: "Shelter Lakeview", slug: "lakeview", units: 20 });

    expect(result.slug).toBe("lakeview");
    const entries = await audit();
    expect(entries).toHaveLength(2);
    expect(entries[1]).toMatchObject({ action: "update", entityLabel: "Shelter Lakeview" });
    expect(entries[1].changedFields).toEqual(["title", "slug", "units"]);
    expect(revalidate).not.toHaveBeenCalled(); // still a draft
  });

  it("keeps the current slug when none is given", async () => {
    const { id } = await createProject(deps, rahim, form);

    expect((await updateProject(deps, rahim, id, { ...form, title: "Renamed" })).slug).toBe("shelter-lake-view");
  });

  it("writes nothing when nothing changed", async () => {
    const { id } = await createProject(deps, rahim, form);

    await updateProject(deps, rahim, id, { ...form, flatSizes: ["1,450 sq ft", "1,800 sq ft"] });

    expect(await audit()).toHaveLength(1);
  });

  it("locks the slug once the project has been published, even after unpublishing", async () => {
    const { id } = await createProject(deps, rahim, form);
    await publishProject(deps, rahim, id);
    await unpublishProject(deps, rahim, id);

    const error = await updateProject(deps, rahim, id, { ...form, slug: "new-url" }).catch((e) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.fieldErrors.slug).toMatch(/can't change once/);
    expect((await getProjectForEdit(deps, rahim, id)).slugLocked).toBe(true);
  });

  it("revalidates the list and the project page when a published project changes", async () => {
    const { id } = await createProject(deps, rahim, form);
    await publishProject(deps, rahim, id);
    revalidate.mockClear();

    await updateProject(deps, rahim, id, { ...form, units: 22 });

    expect(revalidate).toHaveBeenCalledWith(["projects", "project:shelter-lake-view"]);
  });

  it("reports a missing project", async () => {
    await expect(updateProject(deps, rahim, crypto.randomUUID(), form)).rejects.toBeInstanceOf(NotFoundError);
    await expect(updateProject(deps, rahim, "not-a-uuid", form)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("publishing", () => {
  it("publishes and unpublishes, with an audit entry and revalidation each time", async () => {
    const { id } = await createProject(deps, rahim, form);

    await publishProject(deps, rahim, id);
    expect(await getPublishedProjectBySlug(deps, "shelter-lake-view")).not.toBeNull();
    expect(revalidate).toHaveBeenLastCalledWith(["projects", "project:shelter-lake-view"]);

    await unpublishProject(deps, rahim, id);
    expect(await getPublishedProjectBySlug(deps, "shelter-lake-view")).toBeNull();
    expect(revalidate).toHaveBeenCalledTimes(2);

    expect((await audit()).map((entry) => entry.action)).toEqual(["create", "publish", "unpublish"]);
  });

  it("keeps the first publish time when republishing", async () => {
    const { id } = await createProject(deps, rahim, form);
    await publishProject(deps, rahim, id);
    const first = (await getProjectForEdit(deps, rahim, id)).firstPublishedAt;
    await unpublishProject(deps, rahim, id);
    await publishProject(deps, rahim, id);

    expect((await getProjectForEdit(deps, rahim, id)).firstPublishedAt).toEqual(first);
  });

  it("does nothing when already in that state", async () => {
    const { id } = await createProject(deps, rahim, form);
    await unpublishProject(deps, rahim, id);

    expect(await audit()).toHaveLength(1);
    expect(revalidate).not.toHaveBeenCalled();
  });
});

describe("setFeatured", () => {
  it("toggles featured with an update entry", async () => {
    const { id } = await createProject(deps, rahim, form);

    await setFeatured(deps, rahim, id, { featured: true });

    expect((await getProjectForEdit(deps, rahim, id)).featured).toBe(true);
    expect((await audit())[1]).toMatchObject({ action: "update", changedFields: ["featured"] });
  });
});

describe("reorderProjects", () => {
  it("sets the order from the list of ids, with one audit entry", async () => {
    const a = await createProject(deps, rahim, { ...form, title: "A" });
    const b = await createProject(deps, rahim, { ...form, title: "B" });
    const c = await createProject(deps, rahim, { ...form, title: "C" });

    await reorderProjects(deps, rahim, { ids: [c.id, a.id, b.id] });

    expect((await listAllProjects(deps, rahim)).map((p) => p.title)).toEqual(["C", "A", "B"]);
    expect((await audit()).at(-1)).toMatchObject({ action: "reorder", entityId: null });
    expect(revalidate).toHaveBeenCalledWith(["projects"]);
  });

  it("refuses a stale list", async () => {
    const a = await createProject(deps, rahim, { ...form, title: "A" });
    await createProject(deps, rahim, { ...form, title: "B" });

    await expect(reorderProjects(deps, rahim, { ids: [a.id] })).rejects.toBeInstanceOf(ConflictError);
    await expect(reorderProjects(deps, rahim, { ids: [a.id, a.id] })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("deleteProject", () => {
  it("deletes the project and its images, keeping a readable audit entry", async () => {
    const { id } = await createProject(deps, rahim, form);
    await db.insert(projectImages).values({ projectId: id, key: "projects/x/a.webp", isCover: true });
    await publishProject(deps, rahim, id);
    revalidate.mockClear();

    await deleteProject(deps, rahim, id);

    expect(await listAllProjects(deps, rahim)).toEqual([]);
    expect(await db.select().from(projectImages)).toEqual([]);
    expect((await audit()).at(-1)).toMatchObject({ action: "delete", entityId: id, entityLabel: "Shelter Lake View" });
    expect(revalidate).toHaveBeenCalledWith(["projects", "project:shelter-lake-view"]);
  });

  it("then deletes its photos and brochure from storage", async () => {
    const { id } = await createProject(deps, rahim, form);
    await db.update(projects).set({ brochureKey: "projects/x/b.pdf" }).where(eq(projects.id, id));
    await db.insert(projectImages).values([
      { projectId: id, key: "projects/x/a.webp", isCover: true },
      { projectId: id, key: "projects/x/c.jpg", sortOrder: 1 },
    ]);

    await deleteProject(deps, rahim, id);

    expect(storage.deleted.sort()).toEqual(["projects/x/a.webp", "projects/x/b.pdf", "projects/x/c.jpg"]);
  });

  it("stays deleted when the storage delete fails", async () => {
    const { id } = await createProject(deps, rahim, form);
    await db.insert(projectImages).values({ projectId: id, key: "projects/x/a.webp", isCover: true });
    storage.failDeletes = true;

    await deleteProject(deps, rahim, id);

    expect(await listAllProjects(deps, rahim)).toEqual([]);
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("anonymous callers", () => {
  it("are forbidden from every action", async () => {
    const { id } = await createProject(deps, rahim, form);
    const calls = [
      () => listAllProjects(deps, null),
      () => getProjectForEdit(deps, null, id),
      () => createProject(deps, null, form),
      () => updateProject(deps, null, id, form),
      () => publishProject(deps, null, id),
      () => unpublishProject(deps, null, id),
      () => setFeatured(deps, null, id, { featured: true }),
      () => reorderProjects(deps, null, { ids: [id] }),
      () => deleteProject(deps, null, id),
      () => listAudit(deps, null),
    ];

    for (const call of calls) await expect(call()).rejects.toBeInstanceOf(ForbiddenError);
    expect(await audit()).toHaveLength(1);
  });
});

describe("audit log", () => {
  it("lists entries newest first", async () => {
    const { id } = await createProject(deps, rahim, form);
    await publishProject(deps, rahim, id);

    expect((await listAudit(deps, rahim)).map((entry) => entry.action)).toEqual(["publish", "create"]);
  });

  it("refuses updates and deletes", async () => {
    await createProject(deps, rahim, form);

    await expect(db.update(auditLog).set({ actorEmail: "someone-else@example.com" })).rejects.toThrow();
    await expect(db.delete(auditLog).where(eq(auditLog.action, "create"))).rejects.toThrow();
    await expect(db.execute(sql`truncate audit_log`)).rejects.toThrow();
    expect(await audit()).toHaveLength(1);
  });
});
