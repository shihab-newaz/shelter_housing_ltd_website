import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { accounts, admins, users } from "@/server/db/schema";
import { ConflictError, ValidationError } from "@/server/errors";
import { createTestDb } from "@/server/testing/db";
import { checkSessionUser, createFirstOwner, getRole } from "./admins";

const PASSWORD = "correct horse battery";

let db: Database;

beforeEach(async () => {
  db = await createTestDb();
});

describe("createFirstOwner", () => {
  it("creates the Owner with a bcrypt hash, never the password itself", async () => {
    const { email } = await createFirstOwner({ db }, { name: "Shihab", email: " Owner@Example.com ", password: PASSWORD });

    expect(email).toBe("owner@example.com");
    expect(await getRole({ db }, "owner@example.com")).toBe("owner");
    const [user] = await db.select().from(users);
    expect(user).toMatchObject({ name: "Shihab", email: "owner@example.com", emailVerified: true });
    const [account] = await db.select().from(accounts).where(eq(accounts.userId, user.id));
    expect(account.providerId).toBe("credential");
    expect(account.password).toMatch(/^\$2[aby]\$10\$/);
    expect(account.password).not.toContain(PASSWORD);
  });

  it("is refused once an Owner exists", async () => {
    await createFirstOwner({ db }, { name: "First", email: "first@example.com", password: PASSWORD });

    await expect(
      createFirstOwner({ db }, { name: "Second", email: "second@example.com", password: PASSWORD }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(await getRole({ db }, "second@example.com")).toBeNull();
  });

  it("requires a name, a valid email and a password of at least 12 characters", async () => {
    const error = await createFirstOwner({ db }, { name: "", email: "nope", password: "short" }).catch((e) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(Object.keys(error.fieldErrors).sort()).toEqual(["email", "name", "password"]);
    expect(await db.select().from(admins)).toEqual([]);
  });
});

describe("getRole", () => {
  it("returns the role for an allowlisted email, ignoring case and spaces", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });
    expect(await getRole({ db }, "  RAHIM@example.com ")).toBe("admin");
  });

  it("returns null for anyone else", async () => {
    expect(await getRole({ db }, "stranger@example.com")).toBeNull();
    expect(await getRole({ db }, "")).toBeNull();
    expect(await getRole({ db }, null)).toBeNull();
  });
});

describe("checkSessionUser", () => {
  it("allows a stored user who is still on the allowlist", async () => {
    await createFirstOwner({ db }, { name: "Owner", email: "owner@example.com", password: PASSWORD });
    const [user] = await db.select().from(users);

    expect(await checkSessionUser({ db }, user.id)).toEqual({ allowed: true, role: "owner" });
  });

  it("refuses a user who is no longer on the allowlist, and an unknown user", async () => {
    await db.insert(users).values({ id: "u-old", name: "Old", email: "old@example.com" });

    expect(await checkSessionUser({ db }, "u-old")).toEqual({ allowed: false });
    expect(await checkSessionUser({ db }, "u-missing")).toEqual({ allowed: false });
  });
});
