import { beforeEach, describe, expect, it } from "vitest";
import type { Database } from "@/server/db";
import { admins, sessions, users } from "@/server/db/schema";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";
import { createTestDb } from "@/server/testing/db";
import { addAdmin, changeRole, getRole, listAdmins, removeAdmin, type Actor } from "./admins";

const owner: Actor = { email: "owner@example.com", role: "owner" };
const admin: Actor = { email: "rahim@example.com", role: "admin" };

let db: Database;

beforeEach(async () => {
  db = await createTestDb();
  await db.insert(admins).values([
    { email: "owner@example.com", role: "owner" },
    { email: "rahim@example.com", role: "admin", addedBy: "owner@example.com" },
  ]);
});

async function signIn(email: string, id: string) {
  await db.insert(users).values({ id, email, name: `User ${id}` });
  await db
    .insert(sessions)
    .values({ id: `s-${id}`, token: `token-${id}`, userId: id, expiresAt: new Date(Date.now() + 86_400_000) });
}

describe("listAdmins", () => {
  it("lists Owners first, with names of people who have signed in", async () => {
    await signIn("Rahim@Example.com", "u-rahim");

    const list = await listAdmins({ db }, owner);

    expect(list.map((entry) => [entry.email, entry.role, entry.name])).toEqual([
      ["owner@example.com", "owner", null],
      ["rahim@example.com", "admin", "User u-rahim"],
    ]);
  });
});

describe("addAdmin", () => {
  it("lets an Owner add an Admin or an Owner, normalising the email", async () => {
    await addAdmin({ db }, owner, { email: "  Karim@Example.COM ", role: "admin" });
    await addAdmin({ db }, owner, { email: "partner@example.com", role: "owner" });

    expect(await getRole({ db }, "karim@example.com")).toBe("admin");
    expect(await getRole({ db }, "partner@example.com")).toBe("owner");
    const list = await listAdmins({ db }, owner);
    expect(list.find((entry) => entry.email === "karim@example.com")?.addedBy).toBe("owner@example.com");
  });

  it("rejects an email that already has access", async () => {
    await expect(addAdmin({ db }, owner, { email: "RAHIM@example.com", role: "owner" })).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(await getRole({ db }, "rahim@example.com")).toBe("admin");
  });

  it("rejects an invalid email or role", async () => {
    const error = await addAdmin({ db }, owner, { email: "nope", role: "superuser" }).catch((e) => e);

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.fieldErrors).toEqual({ email: "Please enter a valid email address", role: "Choose Owner or Admin" });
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
  it("removes someone and ends their sessions immediately", async () => {
    await signIn("rahim@example.com", "u-rahim");
    await signIn("owner@example.com", "u-owner");

    await removeAdmin({ db }, owner, "rahim@example.com");

    expect(await getRole({ db }, "rahim@example.com")).toBeNull();
    const remaining = await db.select({ userId: sessions.userId }).from(sessions);
    expect(remaining).toEqual([{ userId: "u-owner" }]);
  });

  it("never removes the last Owner", async () => {
    await signIn("owner@example.com", "u-owner");

    await expect(removeAdmin({ db }, owner, "owner@example.com")).rejects.toBeInstanceOf(ConflictError);

    expect(await getRole({ db }, "owner@example.com")).toBe("owner");
    expect(await db.select().from(sessions)).toHaveLength(1);
  });

  it("removes an Owner when another Owner remains", async () => {
    await addAdmin({ db }, owner, { email: "partner@example.com", role: "owner" });

    await removeAdmin({ db }, owner, "owner@example.com");

    expect(await getRole({ db }, "owner@example.com")).toBeNull();
    expect(await getRole({ db }, "partner@example.com")).toBe("owner");
  });

  it("reports an unknown email", async () => {
    await expect(removeAdmin({ db }, owner, "ghost@example.com")).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("Admins", () => {
  it("are forbidden from every allowlist action", async () => {
    await expect(listAdmins({ db }, admin)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addAdmin({ db }, admin, { email: "x@example.com", role: "admin" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(changeRole({ db }, admin, "rahim@example.com", { role: "owner" })).rejects.toBeInstanceOf(ForbiddenError);
    await expect(removeAdmin({ db }, admin, "owner@example.com")).rejects.toBeInstanceOf(ForbiddenError);

    expect(await db.select().from(admins)).toHaveLength(2);
  });
});
