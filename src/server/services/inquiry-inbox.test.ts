import { beforeEach, describe, expect, it } from "vitest";
import type { Actor } from "@/server/auth/actor";
import type { Database } from "@/server/db";
import { inquiries } from "@/server/db/schema";
import { ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { createTestDb } from "@/server/testing/db";
import {
  countInquiriesByStatus,
  deleteInquiry,
  getInquiry,
  listInquiries,
  setInquiryStatus,
} from "./inquiry-inbox";

const admin: Actor = { email: "rahim@example.com", role: "admin" };
const owner: Actor = { email: "owner@example.com", role: "owner" };

let db: Database;
let ids: Record<string, string>;

beforeEach(async () => {
  db = await createTestDb();
  const rows = await db
    .insert(inquiries)
    .values([
      { name: "Oldest", email: "a@example.com", message: "first message", receivedAt: new Date("2026-12-01T10:00:00Z") },
      { name: "Middle", email: "b@example.com", message: "second message", receivedAt: new Date("2026-12-05T10:00:00Z"), status: "contacted" },
      { name: "Newest", email: "c@example.com", message: "third message", receivedAt: new Date("2026-12-09T10:00:00Z") },
    ])
    .returning({ id: inquiries.id, name: inquiries.name });
  ids = Object.fromEntries(rows.map((row) => [row.name, row.id]));
});

describe("listInquiries", () => {
  it("lists newest first", async () => {
    expect((await listInquiries({ db }, admin)).map((row) => row.name)).toEqual(["Newest", "Middle", "Oldest"]);
  });

  it("filters by status", async () => {
    expect((await listInquiries({ db }, admin, { status: "new" })).map((row) => row.name)).toEqual(["Newest", "Oldest"]);
    expect((await listInquiries({ db }, admin, { status: "closed" }))).toEqual([]);
  });

  it("pages with `before`", async () => {
    const page = await listInquiries({ db }, admin, { limit: 2 });
    const next = await listInquiries({ db }, admin, { limit: 2, before: page[1].receivedAt });

    expect(page.map((row) => row.name)).toEqual(["Newest", "Middle"]);
    expect(next.map((row) => row.name)).toEqual(["Oldest"]);
  });

  it("counts by status", async () => {
    expect(await countInquiriesByStatus({ db }, admin)).toEqual({ new: 2, contacted: 1, closed: 0 });
  });
});

describe("getInquiry", () => {
  it("returns the full inquiry", async () => {
    expect(await getInquiry({ db }, admin, ids.Middle)).toMatchObject({ name: "Middle", email: "b@example.com", status: "contacted" });
  });

  it("reports a missing one", async () => {
    await expect(getInquiry({ db }, admin, crypto.randomUUID())).rejects.toBeInstanceOf(NotFoundError);
    await expect(getInquiry({ db }, admin, "nope")).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("setInquiryStatus", () => {
  it("lets an Admin change the status", async () => {
    await setInquiryStatus({ db }, admin, ids.Newest, { status: "contacted" });
    await setInquiryStatus({ db }, admin, ids.Middle, { status: "closed" });

    expect(await countInquiriesByStatus({ db }, admin)).toEqual({ new: 1, contacted: 1, closed: 1 });
  });

  it("rejects an unknown status", async () => {
    await expect(setInquiryStatus({ db }, admin, ids.Newest, { status: "archived" })).rejects.toBeInstanceOf(ValidationError);
  });

  it("reports a missing inquiry", async () => {
    await expect(setInquiryStatus({ db }, admin, crypto.randomUUID(), { status: "closed" })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("deleteInquiry", () => {
  it("refuses Admins", async () => {
    await expect(deleteInquiry({ db }, admin, ids.Oldest)).rejects.toBeInstanceOf(ForbiddenError);
    expect(await listInquiries({ db }, owner)).toHaveLength(3);
  });

  it("lets an Owner delete", async () => {
    await deleteInquiry({ db }, owner, ids.Oldest);

    expect((await listInquiries({ db }, owner)).map((row) => row.name)).toEqual(["Newest", "Middle"]);
    await expect(deleteInquiry({ db }, owner, ids.Oldest)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("anonymous callers", () => {
  it("are forbidden from everything", async () => {
    for (const call of [
      () => listInquiries({ db }, null),
      () => countInquiriesByStatus({ db }, null),
      () => getInquiry({ db }, null, ids.Newest),
      () => setInquiryStatus({ db }, null, ids.Newest, { status: "closed" }),
      () => deleteInquiry({ db }, null, ids.Newest),
    ]) {
      await expect(call()).rejects.toBeInstanceOf(ForbiddenError);
    }
  });
});
