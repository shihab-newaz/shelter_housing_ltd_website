import type { Database } from "@/server/db";

type Batchable = Database & { batch(queries: readonly unknown[]): Promise<unknown[]> };

/**
 * Runs several statements in one transaction and returns their results.
 *
 * Neon's HTTP driver has no interactive transactions, but `batch` sends the
 * statements together and runs them in a single transaction. Elsewhere
 * (PGlite in tests) we use a normal transaction. Because the statements are
 * built up front, a later one can't depend on an earlier one's result:
 * generate ids in the app instead.
 */
export async function atomic(db: Database, build: (q: Database) => readonly PromiseLike<unknown>[]): Promise<unknown[]> {
  if (typeof (db as Partial<Batchable>).batch === "function") {
    const queries = build(db);
    return queries.length === 0 ? [] : (db as Batchable).batch(queries);
  }
  return db.transaction(async (tx) => {
    const results: unknown[] = [];
    for (const query of build(tx as unknown as Database)) results.push(await query);
    return results;
  });
}

/** True for Postgres unique-constraint violations (23505), however the driver wraps them. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  for (let e: unknown = error; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const { code, constraint: name } = e as { code?: string; constraint?: string };
    if (code === "23505") return !constraint || name === constraint || String(e).includes(constraint);
  }
  return false;
}
