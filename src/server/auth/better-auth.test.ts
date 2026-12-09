import { beforeEach, describe, expect, it } from "vitest";
import type { Database } from "@/server/db";
import { sessions } from "@/server/db/schema";
import { addAdmin, changeRole, createFirstOwner, removeAdmin, setPassword } from "@/server/services/admins";
import { createTestDb } from "@/server/testing/db";
import { createAuth, loadAdminSession, NOT_ALLOWED, type Auth } from "./better-auth";

/** The real Better Auth email and password flow against PGlite (with pgcrypto). */

const BASE = "http://localhost:3000";
const PASSWORD = "correct horse battery";
const owner = { email: "owner@example.com", role: "owner" as const };

let db: Database;

beforeEach(async () => {
  db = await createTestDb();
  await createFirstOwner({ db }, { name: "Owner", email: "owner@example.com", password: PASSWORD });
  await addAdmin({ db }, owner, { name: "Rahim", email: "rahim@example.com", role: "admin", password: PASSWORD });
});

function makeAuth(options: { rateLimit?: boolean } = {}): Auth {
  return createAuth({
    db,
    secret: "test-secret-0123456789-abcdefghijklmnopqrstuvwxyz",
    baseURL: BASE,
    rateLimit: options.rateLimit ?? false,
  });
}

function post(auth: Auth, path: string, body: object, headers: Record<string, string> = {}) {
  return auth.handler(
    new Request(`${BASE}/api/auth${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE, "cf-connecting-ip": "203.0.113.7", ...headers },
      body: JSON.stringify(body),
    }),
  );
}

async function signIn(auth: Auth, email: string, password: string) {
  const response = await post(auth, "/sign-in/email", { email, password });
  const sessionCookie = response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .find((cookie) => cookie.startsWith("better-auth.session_token="));
  const body = (await response.json().catch(() => null)) as { code?: string } | null;
  return { status: response.status, code: body?.code, sessionCookie };
}

function sessionFor(auth: Auth, cookie: string) {
  return loadAdminSession({ auth, db }, new Headers({ cookie }));
}

describe("Password sign-in", () => {
  it("signs in an Admin with the right password, ignoring email case", async () => {
    const auth = makeAuth();
    const result = await signIn(auth, "Rahim@Example.com", PASSWORD);

    expect(result.status).toBe(200);
    expect(await sessionFor(auth, result.sessionCookie)).toMatchObject({ email: "rahim@example.com", name: "Rahim", role: "admin" });
  });

  it("refuses a wrong password and an unknown email the same way", async () => {
    const auth = makeAuth();
    const wrong = await signIn(auth, "rahim@example.com", "not the password");
    const unknown = await signIn(auth, "stranger@example.com", PASSWORD);

    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.code).toBe(unknown.code);
    expect(wrong.sessionCookie).toBeUndefined();
    expect(await db.select().from(sessions)).toEqual([]);
  });

  it("refuses someone whose user exists but who is no longer on the allowlist", async () => {
    const { admins } = await import("@/server/db/schema");
    const { eq } = await import("drizzle-orm");
    await db.delete(admins).where(eq(admins.email, "rahim@example.com"));

    const result = await signIn(makeAuth(), "rahim@example.com", PASSWORD);

    expect(result.status).toBe(403);
    expect(result.code).toBe(NOT_ALLOWED);
    expect(await db.select().from(sessions)).toEqual([]);
  });

  it("does not allow signing up", async () => {
    const response = await post(makeAuth(), "/sign-up/email", { name: "Me", email: "me@example.com", password: PASSWORD });
    expect(response.ok).toBe(false);
  });

  it("slows down password guessing from one address", async () => {
    const auth = makeAuth({ rateLimit: true });
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 11; attempt++) {
      statuses.push((await signIn(auth, "rahim@example.com", `guess number ${attempt}`)).status);
    }

    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
    // Even the right password waits.
    expect((await signIn(auth, "rahim@example.com", PASSWORD)).status).toBe(429);
  });
});

describe("Changing your own password", () => {
  it("needs the current password, and the new one works afterwards", async () => {
    const auth = makeAuth();
    const { sessionCookie } = await signIn(auth, "rahim@example.com", PASSWORD);
    const change = (currentPassword: string) =>
      post(auth, "/change-password", { currentPassword, newPassword: "a whole new password" }, { cookie: sessionCookie });

    expect((await change("wrong current password")).ok).toBe(false);
    expect((await change(PASSWORD)).status).toBe(200);

    expect((await signIn(auth, "rahim@example.com", PASSWORD)).status).toBe(401);
    expect((await signIn(auth, "rahim@example.com", "a whole new password")).status).toBe(200);
  });
});

describe("Sessions", () => {
  it("end on the next request once the person is removed, and they can't sign back in", async () => {
    const auth = makeAuth();
    const { sessionCookie } = await signIn(auth, "rahim@example.com", PASSWORD);
    expect(await sessionFor(auth, sessionCookie)).not.toBeNull();

    await removeAdmin({ db }, owner, "rahim@example.com");

    expect(await sessionFor(auth, sessionCookie)).toBeNull();
    expect((await signIn(auth, "rahim@example.com", PASSWORD)).status).toBe(401);
  });

  it("end when an Owner sets a new password", async () => {
    const auth = makeAuth();
    const { sessionCookie } = await signIn(auth, "rahim@example.com", PASSWORD);

    await setPassword({ db }, owner, "rahim@example.com", { password: "set by the owner" });

    expect(await sessionFor(auth, sessionCookie)).toBeNull();
    expect((await signIn(auth, "rahim@example.com", "set by the owner")).status).toBe(200);
  });

  it("reflect a role change on the next request", async () => {
    const auth = makeAuth();
    const { sessionCookie } = await signIn(auth, "rahim@example.com", PASSWORD);

    await changeRole({ db }, owner, "rahim@example.com", { role: "owner" });

    expect(await sessionFor(auth, sessionCookie)).toMatchObject({ role: "owner" });
  });

  it("are not found with a forged cookie", async () => {
    expect(await sessionFor(makeAuth(), "better-auth.session_token=forged.signature")).toBeNull();
  });
});
