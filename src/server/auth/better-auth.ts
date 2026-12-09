import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import type { Database } from "@/server/db";
import * as schema from "@/server/db/schema";
import { checkSessionUser, checkSignIn, getRole } from "@/server/services/admins";
import type { AdminSession } from "./guard";

const DAY = 24 * 60 * 60;

/** The `?error=` code on /admin/sign-in when a Google account is not on the allowlist (or its email is unverified). */
export const NOT_ALLOWED = "not_allowed";

/**
 * Where the site is served. The OAuth redirect URI is `<origin>/api/auth/callback/google`,
 * built from the request's Host header when it is one of these; anything else
 * gets the production origin.
 */
export const SITE_BASE_URL = {
  allowedHosts: [
    "www.shelterhousinglimited.com",
    // The Worker's own address: lets admins sign in before (and besides) the custom domain.
    "shelter-housing-ltd-website.shihab-newaz-5633.workers.dev",
    "localhost:*",
    "127.0.0.1:*",
  ],
  fallback: "https://www.shelterhousinglimited.com",
} satisfies BetterAuthOptions["baseURL"];

export interface AuthConfig {
  db: Database;
  /** AUTH_SECRET: signs the session cookie and encrypts OAuth state. */
  secret: string;
  /** AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET. */
  google: { clientId: string; clientSecret: string };
  /** OWNER_EMAIL: the first Owner, only honoured while the allowlist has no Owner. */
  ownerEmail?: string | null;
  baseURL?: BetterAuthOptions["baseURL"];
}

function notAllowed(): never {
  throw new APIError("FORBIDDEN", { code: NOT_ALLOWED, message: "This Google account doesn't have access." });
}

/**
 * Better Auth (ADR 0004): Google only, sign-in limited to the admin allowlist,
 * database sessions in Neon with no cookie cache, so removing someone from the
 * allowlist (which deletes their sessions) signs them out on their next request.
 */
export function createAuth({ db, secret, google, ownerEmail, baseURL = SITE_BASE_URL }: AuthConfig) {
  const deps = { db, bootstrapOwnerEmail: ownerEmail };

  return betterAuth({
    appName: "Shelter Housing Ltd admin",
    baseURL,
    secret,
    database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
    socialProviders: {
      google: {
        clientId: google.clientId,
        clientSecret: google.clientSecret,
        prompt: "select_account",
        // Sign-in only through the redirect flow, never with an ID token posted by a client.
        disableIdTokenSignIn: true,
      },
    },
    session: {
      expiresIn: 7 * DAY,
      updateAge: DAY,
      // Every request reads the session from the database, so a deleted session ends at once.
      cookieCache: { enabled: false },
    },
    account: {
      // We only need to know who signed in: Google's tokens are never stored
      // (see the account hook below), and never refreshed on later sign-ins.
      updateAccountOnSignIn: false,
      accountLinking: { enabled: false },
    },
    user: {
      // Runs before a user record is created and on every later Google sign-in,
      // with Google's fresh profile, so strangers' profiles are never stored.
      async validateUserInfo({ user, source }) {
        if (source.method !== "oauth" || source.oauth?.providerId !== "google") return { error: NOT_ALLOWED };
        // `emailVerified` is Google's `email_verified` claim from this sign-in.
        const decision = await checkSignIn(deps, { email: user.email, emailVerified: user.emailVerified });
        if (!decision.allowed) return { error: NOT_ALLOWED, errorDescription: "This Google account doesn't have access." };
      },
    },
    databaseHooks: {
      account: {
        create: {
          async before(account) {
            return {
              data: {
                ...account,
                accessToken: null,
                refreshToken: null,
                idToken: null,
                accessTokenExpiresAt: null,
                refreshTokenExpiresAt: null,
              },
            };
          },
        },
      },
      session: {
        create: {
          // Backstop for any path that creates a session: the person must still be on the allowlist.
          async before(session) {
            const decision = await checkSessionUser(deps, session.userId);
            if (!decision.allowed) notAllowed();
          },
        },
      },
    },
    // Endpoints the admin panel doesn't use.
    disabledPaths: [
      "/update-user",
      "/update-session",
      "/delete-user",
      "/change-email",
      "/link-social",
      "/unlink-account",
      "/list-accounts",
      "/account-info",
      "/get-access-token",
      "/refresh-token",
    ],
    // Failed sign-ins land back on the sign-in page with `?error=<code>`.
    onAPIError: { errorURL: "/admin/sign-in" },
    advanced: {
      // Cloudflare sets this to the visitor's IP (used for rate limiting).
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    telemetry: { enabled: false },
    // Lets server actions set and clear the session cookie. Must be the last plugin.
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/**
 * The signed-in admin for a request, or null if signed out, the session has
 * expired or been deleted, or they are no longer on the allowlist.
 */
export async function loadAdminSession(
  { auth, db }: { auth: Auth; db: Database },
  headers: Headers,
): Promise<AdminSession | null> {
  const result = await auth.api.getSession({ headers });
  if (!result) return null;
  const { user } = result;
  const role = await getRole({ db }, user.email);
  if (!role) return null;
  return { userId: user.id, email: user.email, name: user.name || null, image: user.image ?? null, role };
}
