import { eq } from "drizzle-orm";
import type { Database } from "@/server/db";
import { admins, type AdminRole } from "@/server/db/schema";

export interface AdminsDeps {
  db: Database;
  /**
   * The first Owner, from configuration (OWNER_EMAIL). Only honoured while the
   * allowlist has no Owner, so it cannot bring back someone who was removed.
   */
  bootstrapOwnerEmail?: string | null;
}

export type AccessDecision = { allowed: true; role: AdminRole } | { allowed: false };

/** Allowlist emails are compared lowercase and trimmed. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** The role of an allowlisted email, or null if it is not on the allowlist. */
export async function getRole({ db }: Pick<AdminsDeps, "db">, email: string | null | undefined): Promise<AdminRole | null> {
  if (!email?.trim()) return null;
  const [row] = await db
    .select({ role: admins.role })
    .from(admins)
    .where(eq(admins.email, normalizeEmail(email)))
    .limit(1);
  return row?.role ?? null;
}

/**
 * Decides whether a Google account may sign in. Used by the Auth.js
 * `signIn` callback.
 */
export async function checkAllowed(deps: AdminsDeps, email: string | null | undefined): Promise<AccessDecision> {
  if (!email?.trim()) return { allowed: false };
  const normalized = normalizeEmail(email);

  const role = await getRole(deps, normalized);
  if (role) return { allowed: true, role };

  const bootstrap = deps.bootstrapOwnerEmail?.trim() ? normalizeEmail(deps.bootstrapOwnerEmail) : null;
  if (bootstrap !== normalized) return { allowed: false };

  const [anyOwner] = await deps.db.select({ email: admins.email }).from(admins).where(eq(admins.role, "owner")).limit(1);
  if (anyOwner) return { allowed: false };

  await deps.db.insert(admins).values({ email: normalized, role: "owner", addedBy: null }).onConflictDoNothing();
  return { allowed: true, role: "owner" };
}
