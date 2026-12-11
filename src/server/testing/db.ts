import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { fileURLToPath } from "node:url";
import type { Database } from "@/server/db";
import * as schema from "@/server/db/schema";

const migrationsFolder = fileURLToPath(new URL("../../../drizzle", import.meta.url));

/**
 * A fresh in-memory Postgres with the real migrations applied.
 * Each call is isolated, so tests never share state.
 */
export async function createTestDb(): Promise<Database> {
  const client = new PGlite({ extensions: { pgcrypto } });
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as Database;
}
