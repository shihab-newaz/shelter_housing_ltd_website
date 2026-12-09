import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { admins, users } from "@/server/db/schema";
import { createTestDb } from "@/server/testing/db";
import { checkAllowed, checkSessionUser, checkSignIn, getRole } from "./admins";

let db: Database;

beforeEach(async () => {
  db = await createTestDb();
});

describe("checkAllowed", () => {
  it("allows an Admin on the allowlist", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin", addedBy: "owner@example.com" });

    expect(await checkAllowed({ db }, "rahim@example.com")).toEqual({ allowed: true, role: "admin" });
  });

  it("allows an Owner on the allowlist", async () => {
    await db.insert(admins).values({ email: "owner@example.com", role: "owner" });

    expect(await checkAllowed({ db }, "owner@example.com")).toEqual({ allowed: true, role: "owner" });
  });

  it("refuses an email that is not on the allowlist", async () => {
    await db.insert(admins).values({ email: "owner@example.com", role: "owner" });

    expect(await checkAllowed({ db }, "stranger@example.com")).toEqual({ allowed: false });
  });

  it("refuses a missing email", async () => {
    expect(await checkAllowed({ db, bootstrapOwnerEmail: "owner@example.com" }, null)).toEqual({ allowed: false });
    expect(await checkAllowed({ db }, "   ")).toEqual({ allowed: false });
  });

  it("ignores case and surrounding spaces", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });

    expect(await checkAllowed({ db }, "  Rahim@Example.COM ")).toEqual({ allowed: true, role: "admin" });
  });

  it("lets the configured Owner in before any Owner exists, and records them", async () => {
    const decision = await checkAllowed({ db, bootstrapOwnerEmail: " Owner@Example.com" }, "owner@example.com");

    expect(decision).toEqual({ allowed: true, role: "owner" });
    const [row] = await db.select().from(admins).where(eq(admins.email, "owner@example.com"));
    expect(row).toMatchObject({ email: "owner@example.com", role: "owner", addedBy: null });
  });

  it("ignores the configured Owner once the allowlist has an Owner", async () => {
    // The configured Owner was removed or replaced by someone else: they must not get back in.
    await db.insert(admins).values({ email: "new-owner@example.com", role: "owner" });

    expect(await checkAllowed({ db, bootstrapOwnerEmail: "old-owner@example.com" }, "old-owner@example.com")).toEqual({
      allowed: false,
    });
  });

  it("keeps the configured Owner's current role when they are already on the allowlist", async () => {
    await db.insert(admins).values([
      { email: "boss@example.com", role: "owner" },
      { email: "founder@example.com", role: "admin" },
    ]);

    expect(await checkAllowed({ db, bootstrapOwnerEmail: "founder@example.com" }, "founder@example.com")).toEqual({
      allowed: true,
      role: "admin",
    });
  });

  it("does not let a stranger in through the bootstrap path", async () => {
    expect(await checkAllowed({ db, bootstrapOwnerEmail: "owner@example.com" }, "stranger@example.com")).toEqual({
      allowed: false,
    });
    expect(await db.select().from(admins)).toEqual([]);
  });
});

describe("getRole", () => {
  it("returns the role for an allowlisted email, ignoring case", async () => {
    await db.insert(admins).values({ email: "owner@example.com", role: "owner" });

    expect(await getRole({ db }, "OWNER@example.com")).toBe("owner");
  });

  it("returns null for anyone else", async () => {
    expect(await getRole({ db }, "stranger@example.com")).toBeNull();
    expect(await getRole({ db }, undefined)).toBeNull();
  });
});

describe("checkSignIn", () => {
  it("allows a verified, allowlisted Google email", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });

    expect(await checkSignIn({ db }, { email: "Rahim@example.com", emailVerified: true })).toEqual({
      allowed: true,
      role: "admin",
    });
  });

  it("refuses an email Google hasn't verified, even on the allowlist", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });

    expect(await checkSignIn({ db }, { email: "rahim@example.com", emailVerified: false })).toEqual({ allowed: false });
    expect(await checkSignIn({ db }, { email: "rahim@example.com", emailVerified: undefined })).toEqual({ allowed: false });
  });

  it("does not bootstrap the configured Owner from an unverified email", async () => {
    const decision = await checkSignIn(
      { db, bootstrapOwnerEmail: "owner@example.com" },
      { email: "owner@example.com", emailVerified: false },
    );

    expect(decision).toEqual({ allowed: false });
    expect(await db.select().from(admins)).toEqual([]);
  });

  it("bootstraps the configured Owner from a verified email", async () => {
    expect(
      await checkSignIn({ db, bootstrapOwnerEmail: "owner@example.com" }, { email: "owner@example.com", emailVerified: true }),
    ).toEqual({ allowed: true, role: "owner" });
  });
});

describe("checkSessionUser", () => {
  async function addUser(id: string, email: string, emailVerified = true) {
    await db.insert(users).values({ id, email, name: id, emailVerified });
  }

  it("allows a stored user who is still on the allowlist", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });
    await addUser("u-rahim", "rahim@example.com");

    expect(await checkSessionUser({ db }, "u-rahim")).toEqual({ allowed: true, role: "admin" });
  });

  it("refuses a stored user who was removed from the allowlist", async () => {
    await db.insert(admins).values({ email: "owner@example.com", role: "owner" });
    await addUser("u-rahim", "rahim@example.com");

    expect(await checkSessionUser({ db }, "u-rahim")).toEqual({ allowed: false });
  });

  it("refuses an unverified email and an unknown user", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });
    await addUser("u-rahim", "rahim@example.com", false);

    expect(await checkSessionUser({ db }, "u-rahim")).toEqual({ allowed: false });
    expect(await checkSessionUser({ db }, "u-ghost")).toEqual({ allowed: false });
  });
});
