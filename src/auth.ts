import "server-only";
import { getDb } from "@/server/db";
import { createAuth, type Auth } from "@/server/auth/better-auth";

let cached: { key: string; auth: Auth } | undefined;

/**
 * The app's Better Auth instance. Created on first use, because on Workers the
 * environment (AUTH_SECRET, DATABASE_URL) is only readable while handling a request.
 */
export function getAuth(): Auth {
  const env = process.env;
  const secret = env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not set. Add it to .env (next dev) and .dev.vars (preview), or as a Worker secret.");
  }
  const key = [env.DATABASE_URL, secret].join("\n");
  if (cached?.key !== key) cached = { key, auth: createAuth({ db: getDb(), secret }) };
  return cached.auth;
}
