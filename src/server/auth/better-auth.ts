import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { MAX_PASSWORD_BYTES, MIN_PASSWORD_LENGTH } from "@/lib/password-rules";
import type { Database } from "@/server/db";
import * as schema from "@/server/db/schema";
import { checkSessionUser, getRole } from "@/server/services/admins";
import type { AdminSession } from "./guard";
import { postgresPasswordHasher } from "./password";

const DAY = 24 * 60 * 60;
const MINUTE = 60;

/** The error code when someone with a valid password is no longer on the allowlist. */
export const NOT_ALLOWED = "not_allowed";

/**
 * Where the site is served. Cookies and the allowed request origin follow the
 * request's Host header when it is one of these; anything else gets the
 * production origin.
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
  /** AUTH_SECRET: signs the session cookie. */
  secret: string;
  baseURL?: BetterAuthOptions["baseURL"];
  /** Off in tests that aren't about rate limiting. */
  rateLimit?: boolean;
}

function notAllowed(): never {
  throw new APIError("FORBIDDEN", { code: NOT_ALLOWED, message: "This account no longer has access." });
}

/**
 * Better Auth (ADR 0004): email and password only. Accounts are created by an
 * Owner (or the first-Owner script), never by signing up. Passwords are
 * hashed by Postgres. Database sessions in Neon with no cookie cache, so
 * removing someone (which deletes their user and sessions) signs them out on
 * their next request.
 */
export function createAuth({ db, secret, baseURL = SITE_BASE_URL, rateLimit = true }: AuthConfig) {
  return betterAuth({
    appName: "Shelter Housing Ltd admin",
    baseURL,
    secret,
    database: drizzleAdapter(db, { provider: "pg", schema, usePlural: true }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_BYTES,
      password: postgresPasswordHasher(db),
    },
    session: {
      expiresIn: 7 * DAY,
      updateAge: DAY,
      // Every request reads the session from the database, so a deleted session ends at once.
      cookieCache: { enabled: false },
    },
    account: { accountLinking: { enabled: false } },
    rateLimit: {
      enabled: rateLimit,
      // Kept in Neon: a Worker's memory isn't shared between requests.
      storage: "database",
      window: MINUTE,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 15 * MINUTE, max: 10 },
        "/change-password": { window: 15 * MINUTE, max: 10 },
      },
    },
    databaseHooks: {
      session: {
        create: {
          // Every sign-in: the person must still be on the allowlist.
          async before(session) {
            const decision = await checkSessionUser({ db }, session.userId);
            if (!decision.allowed) notAllowed();
          },
        },
      },
    },
    // Endpoints the admin panel doesn't use.
    disabledPaths: [
      "/sign-up/email",
      "/sign-in/social",
      "/request-password-reset",
      "/reset-password",
      "/send-verification-email",
      "/verify-email",
      "/update-user",
      "/update-session",
      "/delete-user",
      "/change-email",
      "/set-password",
      "/link-social",
      "/unlink-account",
      "/list-accounts",
      "/account-info",
      "/get-access-token",
      "/refresh-token",
    ],
    advanced: {
      // Cloudflare sets this to the visitor's IP (used for rate limiting).
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    telemetry: { enabled: false },
    // Lets server actions clear the session cookie on sign-out. Must be the last plugin.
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
