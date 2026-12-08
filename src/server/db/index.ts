import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/**
 * Any Drizzle Postgres database with our schema: Neon over HTTP in the app,
 * PGlite in tests. Services depend on this type, never on a concrete driver.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

let cached: { url: string; db: Database } | undefined;

/** The app's database, using Neon's HTTP driver (works inside Workers). */
export function getDb(): Database {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add it to .env (next dev) and .dev.vars (wrangler), or as a Worker secret in production.",
    );
  }
  if (cached?.url !== url) {
    cached = { url, db: drizzle(neon(url), { schema }) as unknown as Database };
  }
  return cached.db;
}

export { schema };
