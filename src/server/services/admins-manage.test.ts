import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { accounts, admins, sessions, users } from "@/server/db/schema";
import { postgresPasswordHasher } from "@/server/auth/password";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { createTestDb } from "@/server/testing/db";
import {
  addAdmin,
  changeRole,
  createFirstOwner,
  getRole,
  listAdmins,
  removeAdmin,
  setPassword,
  type Actor,
} from "./admins";

const owner: Actor = { email: "owner@example.com", role: "owner" };
const admin: Actor = { email: "rahim@example.com", role: "admin" };
const PASSWORD = "correct horse battery";

let db: Database;

beforeEach(async () => {
  db = await createTestDb();
  await createFirstOwner({ db }, { name: "Owner", email: "owner@example.com", password: PASSWORD });
  await addAdmin({ db }, owner, { name: "Rahim", email: "rahim@example.com", role: "admin", password: PASSWORD });
});

const userId = async (email: string) => (await db.select().from(users).where(eq(users.email, email)))[0]?.id;

async function startSession(email: string) {
  const id = await userId(email);
  await db.insert(sessions).values({ id: `s-${id}`, token: `token-${id}`, userId: id, expiresAt: new Date(Date.now() + 86_400_000) });
}

async function passwordWorks(email: string, password: string) {
  const [account] = await db.select().from(accounts).where(eq(accounts.userId, await userId(email)));
  return postgresPasswordHasher(db).verify({ hash: account.password, password });
}

describe("listAdmins", () => {
  it("lists Owners first, with their names and who added them", async () => {
    const list = await listAdmins({ db }, owner);

    expect(list.map((entry) => [entry.email, entry.role, entry.name, entry.addedBy])).toEqual([
      ["owner@example.com", "owner", "Owner", null],
      ["rahim@example.com", "admin", "Rahim", "owner@example.com"],
    ]);
  });
});

describe("addAdmin", () => {
  it("creates an account with the starting password, normalising the email", async () => {
    await addAdmin({ db }, owner, { name: "Karim", email: "  Karim@Example.COM ", role: "admin", password: "another good password" });
    await addAdmin({ db }, owner, { name: "Partner", email: "partner@example.com", role: "owner", password: PASSWORD });

    expect(await getRole({ db }, "karim@example.com")).toBe("admin");
    expect(await getRole({ db }, "partner@example.com")).toBe("owner");
    expect(await passwordWorks("karim@example.com", "another good password")).toBe(true);
    expect(await passwordWorks("karim@example.com", PASSWORD)).toBe(false);
  });

  it("rejects an email that already has access", async () => {
    await expect(
      addAdmin({ db }, owner, { name: "Again", email: "RAHIM@example.com", role: "owner", password: PASSWORD }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(await getRole({ db }, "rahim@example.com")).toBe("admin");
  });

  it("replaces a user left behind without access", async () => {
    await db.insert(users).values({ id: "u-stale", name: "Stale", email: "karim@example.com" });

    await addAdmin({ db }, owner, { name: "Karim", email: "karim@example.com", role: "admin", password: PASSWORD });

    expect(await userId("karim@example.com")).not.toBe("u-stale");
    expect(await passwordWorks("karim@example.com", PASSWORD)).toBe(true);
  });

  it("rejects a missing name, an invalid email or role, and a short password", async () => {
    const error = await addAdmin({ db }, owner, { name: " ", email: "nope", role: "superuser", password: "short" }).catch((e) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.fieldErrors).toEqual({
      name: "Name is required",
      email: "Please enter a valid email address",
      role: "Choose Owner or Admin",
      password: "Use at least 12 characters.",
    });
  });
});

describe("setPassword", () => {
  it("sets a new password and signs the person out everywhere", async () => {
    await startSession("rahim@example.com");
    await startSession("owner@example.com");

    await setPassword({ db }, owner, "Rahim@Example.com", { password: "brand new password" });

    expect(await passwordWorks("rahim@example.com", "brand new password")).toBe(true);
    expect(await passwordWorks("rahim@example.com", PASSWORD)).toBe(false);
    const remaining = await db.select({ userId: sessions.userId }).from(sessions);
    expect(remaining).toEqual([{ userId: await userId("owner@example.com") }]);
  });

  it("rejects a short password and an unknown email", async () => {
    await expect(setPassword({ db }, owner, "rahim@example.com", { password: "short" })).rejects.toBeInstanceOf(ValidationError);
    await expect(setPassword({ db }, owner, "ghost@example.com", { password: PASSWORD })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("changeRole", () => {
  it("lets an Owner promote and demote", async () => {
    await changeRole({ db }, owner, "rahim@example.com", { role: "owner" });
    expect(await getRole({ db }, "rahim@example.com")).toBe("owner");

    await changeRole({ db }, owner, "OWNER@example.com", { role: "admin" });
    expect(await getRole({ db }, "owner@example.com")).toBe("admin");
  });

  it("never demotes the last Owner", async () => {
    await expect(changeRole({ db }, owner, "owner@example.com", { role: "admin" })).rejects.toBeInstanceOf(ConflictError);
    expect(await getRole({ db }, "owner@example.com")).toBe("owner");
  });

  it("allows setting the last Owner to Owner again", async () => {
    await expect(changeRole({ db }, owner, "owner@example.com", { role: "owner" })).resolves.toBeUndefined();
  });

  it("reports an unknown email", async () => {
    await expect(changeRole({ db }, owner, "ghost@example.com", { role: "admin" })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("removeAdmin", () => {
  it("removes their access, account and password, and ends their sessions", async () => {
    await startSession("rahim@example.com");
    await startSession("owner@example.com");

    await removeAdmin({ db }, owner, "rahim@example.com");

    expect(await getRole({ db }, "rahim@example.com")).toBeNull();
    expect(await userId("rahim@example.com")).toBeUndefined();
    expect(await db.select().from(accounts)).toHaveLength(1);
    expect(await db.select({ userId: sessions.userId }).from(sessions)).toEqual([{ userId: await userId("owner@example.com") }]);
  });

  it("never removes the last Owner", async () => {
    await startSession("owner@example.com");

    await expect(removeAdmin({ db }, owner, "owner@example.com")).rejects.toBeInstanceOf(ConflictError);

    expect(await getRole({ db }, "owner@example.com")).toBe("owner");
    expect(await db.select().from(sessions)).toHaveLength(1);
  });

  it("removes an Owner when another Owner remains", async () => {
    await addAdmin({ db }, owner, { name: "Partner", email: "partner@example.com", role: "owner", password: PASSWORD });

    await removeAdmin({ db }, owner, "owner@example.com");

    expect(await getRole({ db }, "owner@example.com")).toBeNull();
    expect(await getRole({ db }, "partner@example.com")).toBe("owner");
  });

  it("reports an unknown email", async () => {
    await expect(removeAdmin({ db }, owner, "ghost@example.com")).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("Admins", () => {
  it("are forbidden from every team action", async () => {
    const person = { name: "X", email: "x@example.com", role: "admin", password: PASSWORD };
    await expect(listAdmins({ db }, admin)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addAdmin({ db }, admin, person)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setPassword({ db }, admin, "owner@example.com", { password: PASSWORD })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(changeRole({ db }, admin, "rahim@example.com", { role: "owner" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(removeAdmin({ db }, admin, "owner@example.com")).rejects.toBeInstanceOf(ForbiddenError);

    expect(await db.select().from(admins)).toHaveLength(2);
  });
});
