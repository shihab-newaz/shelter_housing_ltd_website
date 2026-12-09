import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/server/db";
import { accounts, admins, sessions, users } from "@/server/db/schema";
import { changeRole, removeAdmin } from "@/server/services/admins";
import { createTestDb } from "@/server/testing/db";
import { createAuth, loadAdminSession, NOT_ALLOWED, type Auth } from "./better-auth";

/**
 * The real Better Auth sign-in flow against PGlite. Only Google's token
 * endpoint is faked: it returns an ID token with the profile under test.
 */

const BASE = "http://localhost:3000";

interface GoogleProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
}

let db: Database;
let googleProfile: GoogleProfile;

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

beforeEach(async () => {
  db = await createTestDb();
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://oauth2.googleapis.com/token")) throw new Error(`Unexpected fetch: ${url}`);
    const claims = { iss: "https://accounts.google.com", aud: "client-id", name: "Test Person", ...googleProfile };
    return Response.json({
      access_token: "google-access-token",
      refresh_token: "google-refresh-token",
      id_token: `${base64url({ alg: "RS256", typ: "JWT" })}.${base64url(claims)}.signature`,
      expires_in: 3600,
      token_type: "Bearer",
      scope: "openid email profile",
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function makeAuth(ownerEmail?: string): Auth {
  return createAuth({
    db,
    secret: "test-secret-0123456789-abcdefghijklmnopqrstuvwxyz",
    google: { clientId: "client-id", clientSecret: "client-secret" },
    ownerEmail,
    baseURL: BASE,
  });
}

/** Starts a Google sign-in and completes Google's redirect back to us. */
async function signInWithGoogle(auth: Auth, profile: GoogleProfile) {
  googleProfile = profile;
  const start = await auth.handler(
    new Request(`${BASE}/api/auth/sign-in/social`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({ provider: "google", callbackURL: "/admin", errorCallbackURL: "/admin/sign-in" }),
    }),
  );
  const { url } = (await start.json()) as { url: string };
  const googleURL = new URL(url);
  const stateCookies = start.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

  const callback = await auth.handler(
    new Request(`${BASE}/api/auth/callback/google?code=auth-code&state=${googleURL.searchParams.get("state")}`, {
      headers: { cookie: stateCookies },
    }),
  );
  const sessionCookie = callback.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .find((cookie) => cookie.startsWith("better-auth.session_token="));
  return { googleURL, location: callback.headers.get("location"), sessionCookie };
}

function sessionFor(auth: Auth, cookie: string) {
  return loadAdminSession({ auth, db }, new Headers({ cookie }));
}

describe("Google sign-in", () => {
  it("sends people to Google with our callback URL", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });

    const { googleURL } = await signInWithGoogle(makeAuth(), {
      sub: "g-rahim",
      email: "rahim@example.com",
      email_verified: true,
    });

    expect(googleURL.origin).toBe("https://accounts.google.com");
    expect(googleURL.searchParams.get("redirect_uri")).toBe(`${BASE}/api/auth/callback/google`);
    expect(googleURL.searchParams.get("prompt")).toBe("select_account");
  });

  it("signs in an allowlisted Admin, without storing Google's tokens", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });
    const auth = makeAuth();

    const result = await signInWithGoogle(auth, { sub: "g-rahim", email: "Rahim@Example.com", email_verified: true });

    expect(result.location).toBe("/admin");
    expect(result.sessionCookie).toBeDefined();
    expect(await sessionFor(auth, result.sessionCookie)).toMatchObject({
      email: "rahim@example.com",
      name: "Test Person",
      role: "admin",
    });
    const [account] = await db.select().from(accounts);
    expect(account).toMatchObject({
      providerId: "google",
      accountId: "g-rahim",
      accessToken: null,
      refreshToken: null,
      idToken: null,
      accessTokenExpiresAt: null,
      refreshTokenExpiresAt: null,
    });
  });

  it("refuses a stranger and stores nothing about them", async () => {
    await db.insert(admins).values({ email: "owner@example.com", role: "owner" });

    const result = await signInWithGoogle(makeAuth(), {
      sub: "g-stranger",
      email: "stranger@example.com",
      email_verified: true,
    });

    const location = new URL(result.location, BASE);
    expect(location.pathname).toBe("/admin/sign-in");
    expect(location.searchParams.get("error")).toBe(NOT_ALLOWED);
    expect(result.sessionCookie).toBeUndefined();
    expect(await db.select().from(users)).toEqual([]);
    expect(await db.select().from(accounts)).toEqual([]);
    expect(await db.select().from(sessions)).toEqual([]);
  });

  it("refuses an allowlisted email that Google hasn't verified", async () => {
    await db.insert(admins).values({ email: "rahim@example.com", role: "admin" });

    const result = await signInWithGoogle(makeAuth(), {
      sub: "g-rahim",
      email: "rahim@example.com",
      email_verified: false,
    });

    expect(new URL(result.location, BASE).searchParams.get("error")).toBe(NOT_ALLOWED);
    expect(await db.select().from(users)).toEqual([]);
  });

  it("makes the configured Owner the first Owner", async () => {
    const auth = makeAuth("owner@example.com");

    const result = await signInWithGoogle(auth, { sub: "g-owner", email: "owner@example.com", email_verified: true });

    expect(await sessionFor(auth, result.sessionCookie)).toMatchObject({ email: "owner@example.com", role: "owner" });
  });
});

describe("Sessions", () => {
  it("end on the next request once the person is removed, and they can't sign back in", async () => {
    await db.insert(admins).values([
      { email: "owner@example.com", role: "owner" },
      { email: "rahim@example.com", role: "admin" },
    ]);
    const auth = makeAuth();
    const rahim = { sub: "g-rahim", email: "rahim@example.com", email_verified: true };
    const { sessionCookie } = await signInWithGoogle(auth, rahim);
    expect(await sessionFor(auth, sessionCookie)).not.toBeNull();

    await removeAdmin({ db }, { email: "owner@example.com", role: "owner" }, "rahim@example.com");

    expect(await sessionFor(auth, sessionCookie)).toBeNull();
    const again = await signInWithGoogle(auth, rahim);
    expect(new URL(again.location, BASE).searchParams.get("error")).toBe(NOT_ALLOWED);
    expect(again.sessionCookie).toBeUndefined();
    expect(await db.select().from(sessions)).toEqual([]);
  });

  it("reflect a role change on the next request", async () => {
    await db.insert(admins).values([
      { email: "owner@example.com", role: "owner" },
      { email: "rahim@example.com", role: "admin" },
    ]);
    const auth = makeAuth();
    const { sessionCookie } = await signInWithGoogle(auth, {
      sub: "g-rahim",
      email: "rahim@example.com",
      email_verified: true,
    });

    await changeRole({ db }, { email: "owner@example.com", role: "owner" }, "rahim@example.com", { role: "owner" });

    expect(await sessionFor(auth, sessionCookie)).toMatchObject({ role: "owner" });
  });

  it("are not found with a forged cookie", async () => {
    expect(await sessionFor(makeAuth(), "better-auth.session_token=forged.signature")).toBeNull();
  });
});
