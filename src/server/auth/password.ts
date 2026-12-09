import { sql, type SQL } from "drizzle-orm";
import type { Database } from "@/server/db";

/**
 * Passwords are hashed with bcrypt by Postgres (the pgcrypto extension), not
 * in the Worker: a deliberately slow hash would use up the free plan's 10 ms
 * of CPU per request, while waiting on the database costs almost none.
 * The password travels to Neon over TLS as a query parameter.
 */

/** bcrypt work factor: 2^10 rounds, roughly 50–100 ms on the database. */
const BCRYPT_COST = 10;

/** SQL for a fresh bcrypt hash of `password`, for use in inserts and updates. */
export function hashPasswordSql(password: string): SQL {
  return sql`crypt(${password}, gen_salt('bf', ${sql.raw(String(BCRYPT_COST))}))`;
}

async function one<T>(db: Database, query: SQL): Promise<T | undefined> {
  const result = (await db.execute(query)) as unknown as { rows?: T[] } | T[];
  const rows = Array.isArray(result) ? result : (result.rows ?? []);
  return rows[0];
}

/** Better Auth's `emailAndPassword.password` option. */
export function postgresPasswordHasher(db: Database) {
  return {
    async hash(password: string): Promise<string> {
      const row = await one<{ hash: string }>(db, sql`select ${hashPasswordSql(password)} as hash`);
      if (!row?.hash) throw new Error("Postgres returned no password hash");
      return row.hash;
    },
    async verify({ hash, password }: { hash: string; password: string }): Promise<boolean> {
      if (!hash?.startsWith("$2")) return false;
      try {
        const row = await one<{ ok: boolean }>(db, sql`select crypt(${password}, ${hash}) = ${hash} as ok`);
        return row?.ok === true;
      } catch {
        return false;
      }
    },
  };
}
