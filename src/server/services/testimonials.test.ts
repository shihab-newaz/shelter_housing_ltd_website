import { beforeEach, describe, expect, it, vi } from "vitest";
import { testimonials as hardcoded } from "@/constants/testimonials";
import type { Actor } from "@/server/auth/actor";
import type { Database } from "@/server/db";
import { auditLog } from "@/server/db/schema";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { createTestDb } from "@/server/testing/db";
import {
  createTestimonial,
  deleteTestimonial,
  getTestimonial,
  listAllTestimonials,
  listPublishedTestimonials,
  publishTestimonial,
  reorderTestimonials,
  seedTestimonials,
  unpublishTestimonial,
  updateTestimonial,
  type TestimonialsDeps,
} from "./testimonials";

const admin: Actor = { email: "rahim@example.com", role: "admin" };
const fatima = { quote: "Beautiful apartment, outstanding craftsmanship.", author: "Fatima Rahman", role: "Bashundhara Residency Owner" };

let db: Database;
let revalidate: ReturnType<typeof vi.fn<(tags: string[]) => void>>;
let deps: TestimonialsDeps;

beforeEach(async () => {
  db = await createTestDb();
  revalidate = vi.fn<(tags: string[]) => void>();
  deps = { db, revalidate };
});

const audit = () => db.select().from(auditLog).orderBy(auditLog.at);

describe("public list", () => {
  it("hides drafts and follows the display order", async () => {
    const a = await createTestimonial(deps, admin, { ...fatima, author: "A" });
    const b = await createTestimonial(deps, admin, { ...fatima, author: "B" });
    await createTestimonial(deps, admin, { ...fatima, author: "Draft" });
    await publishTestimonial(deps, admin, a.id);
    await publishTestimonial(deps, admin, b.id);

    expect((await listPublishedTestimonials(deps)).map((t) => t.author)).toEqual(["A", "B"]);

    const all = await listAllTestimonials(deps, admin);
    await reorderTestimonials(deps, admin, { ids: [all[2].id, b.id, a.id] });
    expect((await listPublishedTestimonials(deps)).map((t) => t.author)).toEqual(["B", "A"]);
  });
});

describe("changes", () => {
  it("write one audit entry each and revalidate when public", async () => {
    const { id } = await createTestimonial(deps, admin, fatima);
    expect(revalidate).not.toHaveBeenCalled();

    await publishTestimonial(deps, admin, id);
    await updateTestimonial(deps, admin, id, { ...fatima, role: "Owner, Bashundhara" });
    await unpublishTestimonial(deps, admin, id);
    await deleteTestimonial(deps, admin, id);

    expect((await audit()).map((entry) => [entry.action, entry.entityType, entry.entityLabel])).toEqual([
      ["create", "testimonial", "Fatima Rahman"],
      ["publish", "testimonial", "Fatima Rahman"],
      ["update", "testimonial", "Fatima Rahman"],
      ["unpublish", "testimonial", "Fatima Rahman"],
      ["delete", "testimonial", "Fatima Rahman"],
    ]);
    expect((await audit())[2].changedFields).toEqual(["role"]);
    expect(revalidate.mock.calls).toEqual([[["testimonials"]], [["testimonials"]], [["testimonials"]]]);
    await expect(getTestimonial(deps, admin, id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("skips unchanged saves", async () => {
    const { id } = await createTestimonial(deps, admin, fatima);
    await updateTestimonial(deps, admin, id, { ...fatima, quote: `  ${fatima.quote} ` });

    expect(await audit()).toHaveLength(1);
  });

  it("validates input and rejects an exact duplicate", async () => {
    const error = await createTestimonial(deps, admin, { quote: " ", author: "" }).catch((e) => e);
    expect(error.fieldErrors).toEqual({ quote: "Quote is required", author: "Name is required" });

    await createTestimonial(deps, admin, fatima);
    await expect(createTestimonial(deps, admin, fatima)).rejects.toBeInstanceOf(ValidationError);
  });

  it("refuses a stale reorder", async () => {
    const { id } = await createTestimonial(deps, admin, fatima);
    await createTestimonial(deps, admin, { ...fatima, author: "Other" });

    await expect(reorderTestimonials(deps, admin, { ids: [id] })).rejects.toBeInstanceOf(ConflictError);
  });
});

describe("anonymous callers", () => {
  it("are forbidden from every admin action", async () => {
    const { id } = await createTestimonial(deps, admin, fatima);

    for (const call of [
      () => listAllTestimonials(deps, null),
      () => getTestimonial(deps, null, id),
      () => createTestimonial(deps, null, fatima),
      () => updateTestimonial(deps, null, id, fatima),
      () => publishTestimonial(deps, null, id),
      () => unpublishTestimonial(deps, null, id),
      () => reorderTestimonials(deps, null, { ids: [id] }),
      () => deleteTestimonial(deps, null, id),
    ]) {
      await expect(call()).rejects.toBeInstanceOf(ForbiddenError);
    }
  });
});

describe("seedTestimonials", () => {
  it("loads today's testimonials as published, without duplicates on re-run", async () => {
    expect(await seedTestimonials(deps, hardcoded)).toBe(hardcoded.length);
    expect(await seedTestimonials(deps, hardcoded)).toBe(0);

    expect((await listPublishedTestimonials(deps)).map((t) => t.author)).toEqual(hardcoded.map((t) => t.author));
  });
});
