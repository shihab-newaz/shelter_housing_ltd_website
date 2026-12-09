import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import type { Actor } from "@/server/auth/actor";
import type { Database } from "@/server/db";
import { auditLog, projects } from "@/server/db/schema";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { createTestDb } from "@/server/testing/db";
import { FakeStorage, SAMPLE_FILES } from "@/server/testing/storage";
import { createProject, publishProject, type ProjectAdminDeps } from "./project-admin";
import {
  addProjectImage,
  listProjectImages,
  removeProjectBrochure,
  removeProjectImage,
  reorderProjectImages,
  setProjectBrochure,
  setProjectCover,
} from "./project-media";
import { getPublishedProjectBySlug } from "./projects";

const rahim: Actor = { email: "rahim@example.com", role: "admin" };
const photo = { bytes: SAMPLE_FILES.jpeg };
const pdf = { bytes: SAMPLE_FILES.pdf };

let db: Database;
let storage: FakeStorage;
let revalidate: ReturnType<typeof vi.fn<(tags: string[]) => void>>;
let log: ReturnType<typeof vi.fn<(message: string, error: unknown) => void>>;
let deps: ProjectAdminDeps;
let projectId: string;

beforeEach(async () => {
  db = await createTestDb();
  storage = new FakeStorage();
  revalidate = vi.fn<(tags: string[]) => void>();
  log = vi.fn<(message: string, error: unknown) => void>();
  deps = { db, storage, revalidate, log };
  ({ id: projectId } = await createProject(deps, rahim, { title: "Shelter Lake View", location: "Gulshan", status: "ongoing" }));
});

const images = () => listProjectImages(deps, rahim, projectId);
const covers = async () => (await images()).filter((image) => image.isCover).map((image) => image.id);
const lastAudit = async () => (await db.select().from(auditLog).orderBy(auditLog.at)).at(-1);

async function addThree() {
  const a = await addProjectImage(deps, rahim, projectId, photo);
  const b = await addProjectImage(deps, rahim, projectId, { bytes: SAMPLE_FILES.png });
  const c = await addProjectImage(deps, rahim, projectId, { bytes: SAMPLE_FILES.webp });
  return [a, b, c];
}

describe("addProjectImage", () => {
  it("stores the photo and adds it to the end; the first one becomes the cover", async () => {
    const [a, b, c] = await addThree();

    expect(await images()).toEqual([
      expect.objectContaining({ id: a.id, isCover: true, sortOrder: 0, alt: "Shelter Lake View" }),
      expect.objectContaining({ id: b.id, isCover: false, sortOrder: 1 }),
      expect.objectContaining({ id: c.id, isCover: false, sortOrder: 2 }),
    ]);
    expect([...storage.files.keys()].sort()).toEqual([a.key, b.key, c.key].sort());
    expect(a.key).toMatch(new RegExp(`^projects/${projectId}/.+\\.jpg$`));
    expect(await lastAudit()).toMatchObject({ action: "update", entityId: projectId, changedFields: ["images"] });
  });

  it("rejects files that aren't photos, storing nothing", async () => {
    await expect(addProjectImage(deps, rahim, projectId, pdf)).rejects.toThrow(ValidationError);
    expect(storage.files.size).toBe(0);
    expect(await images()).toEqual([]);
  });

  it("doesn't store anything for a missing project", async () => {
    await expect(addProjectImage(deps, rahim, crypto.randomUUID(), photo)).rejects.toThrow(NotFoundError);
    expect(storage.files.size).toBe(0);
  });

  it("revalidates the public pages only once the project is published", async () => {
    await addProjectImage(deps, rahim, projectId, photo);
    expect(revalidate).not.toHaveBeenCalled();

    await publishProject(deps, rahim, projectId);
    revalidate.mockClear();
    await addProjectImage(deps, rahim, projectId, photo);
    expect(revalidate).toHaveBeenCalledWith(["projects", "project:shelter-lake-view"]);
  });
});

describe("reorderProjectImages", () => {
  it("sets the gallery order, which the public site follows after the cover", async () => {
    const [a, b, c] = await addThree();
    await publishProject(deps, rahim, projectId);

    await reorderProjectImages(deps, rahim, projectId, { ids: [c.id, a.id, b.id] });

    expect((await images()).map((image) => image.id)).toEqual([c.id, a.id, b.id]);
    const live = await getPublishedProjectBySlug(deps, "shelter-lake-view");
    expect(live?.images.map((image) => image.key)).toEqual([a.key, c.key, b.key]);
    expect(await lastAudit()).toMatchObject({ changedFields: ["images"] });
  });

  it("refuses a list that doesn't match the current photos", async () => {
    const [a, b] = await addThree();
    await expect(reorderProjectImages(deps, rahim, projectId, { ids: [a.id, b.id] })).rejects.toThrow(ConflictError);
  });
});

describe("setProjectCover", () => {
  it("moves the cover, keeping exactly one", async () => {
    const [a, , c] = await addThree();

    await setProjectCover(deps, rahim, projectId, c.id);

    expect(await covers()).toEqual([c.id]);
    expect(await lastAudit()).toMatchObject({ changedFields: ["cover"] });
    expect(a.isCover).toBe(true);
  });

  it("does nothing when it's already the cover, and NotFound for another project's photo", async () => {
    const [a] = await addThree();
    const before = (await db.select().from(auditLog)).length;
    await setProjectCover(deps, rahim, projectId, a.id);
    expect((await db.select().from(auditLog)).length).toBe(before);

    const { id: other } = await createProject(deps, rahim, { title: "Other", location: "Dhaka", status: "upcoming" });
    await expect(setProjectCover(deps, rahim, other, a.id)).rejects.toThrow(NotFoundError);
  });
});

describe("removeProjectImage", () => {
  it("removes the photo, then deletes its file", async () => {
    const [, b] = await addThree();

    await removeProjectImage(deps, rahim, projectId, b.id);

    expect((await images()).map((image) => image.id)).not.toContain(b.id);
    expect(storage.deleted).toEqual([b.key]);
  });

  it("passes the cover to the next photo when the cover is removed", async () => {
    const [a, b, c] = await addThree();
    await reorderProjectImages(deps, rahim, projectId, { ids: [a.id, c.id, b.id] });

    await removeProjectImage(deps, rahim, projectId, a.id);

    expect(await covers()).toEqual([c.id]);
  });

  it("keeps the removal when the file can't be deleted", async () => {
    const [a] = await addThree();
    storage.failDeletes = true;

    await removeProjectImage(deps, rahim, projectId, a.id);

    expect(await images()).toHaveLength(2);
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("brochure", () => {
  const brochureKey = async () => (await db.select().from(projects).where(eq(projects.id, projectId)))[0].brochureKey;

  it("stores a PDF and replaces the previous one, deleting the old file", async () => {
    const first = await setProjectBrochure(deps, rahim, projectId, pdf);
    const second = await setProjectBrochure(deps, rahim, projectId, pdf);

    expect(await brochureKey()).toBe(second.brochureKey);
    expect(storage.deleted).toEqual([first.brochureKey]);
    expect(await lastAudit()).toMatchObject({ changedFields: ["brochure"] });
  });

  it("rejects anything but a PDF", async () => {
    await expect(setProjectBrochure(deps, rahim, projectId, photo)).rejects.toThrow(ValidationError);
    expect(await brochureKey()).toBeNull();
  });

  it("can be removed; the file is deleted, and a failed delete doesn't undo it", async () => {
    const { brochureKey: key } = await setProjectBrochure(deps, rahim, projectId, pdf);
    storage.failDeletes = true;

    await removeProjectBrochure(deps, rahim, projectId);

    expect(await brochureKey()).toBeNull();
    expect(storage.files.has(key)).toBe(true);
    expect(log).toHaveBeenCalledOnce();
  });
});

describe("anonymous callers", () => {
  it("are forbidden from every action and store nothing", async () => {
    const [a] = await addThree();
    const stored = storage.files.size;
    const calls = [
      () => listProjectImages(deps, null, projectId),
      () => addProjectImage(deps, null, projectId, photo),
      () => reorderProjectImages(deps, null, projectId, { ids: [a.id] }),
      () => setProjectCover(deps, null, projectId, a.id),
      () => removeProjectImage(deps, null, projectId, a.id),
      () => setProjectBrochure(deps, null, projectId, pdf),
      () => removeProjectBrochure(deps, null, projectId),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow(ForbiddenError);
    expect(storage.files.size).toBe(stored);
  });
});
