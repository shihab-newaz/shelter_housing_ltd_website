import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";
import { addAdminSchema, changeRoleSchema } from "@/lib/admin-access";
import type { Database } from "@/server/db";
import { admins, sessions, users, type AdminRole } from "@/server/db/schema";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";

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
 * Decides whether an email is on the allowlist (or is the bootstrap Owner,
 * who is added as the first Owner here).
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

/** Who Google says is signing in. */
export interface SignInIdentity {
  email: string | null | undefined;
  /** Google's `email_verified` claim. */
  emailVerified: boolean | null | undefined;
}

/**
 * Decides whether a Google sign-in may go ahead: Google must have verified the
 * email, and it must be on the allowlist. Checked before a user record is
 * created, so strangers' profiles are never stored, and on every later sign-in.
 */
export async function checkSignIn(deps: AdminsDeps, identity: SignInIdentity): Promise<AccessDecision> {
  if (identity.emailVerified !== true) return { allowed: false };
  return checkAllowed(deps, identity.email);
}

/**
 * Decides whether a session may be created for a stored user: they must still
 * be on the allowlist. The last check before anyone gets a session cookie.
 */
export async function checkSessionUser(deps: AdminsDeps, userId: string): Promise<AccessDecision> {
  const [user] = await deps.db
    .select({ email: users.email, emailVerified: users.emailVerified })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return { allowed: false };
  return checkSignIn(deps, user);
}

// ---------------------------------------------------------------------------
// Allowlist management: Owners only.
// ---------------------------------------------------------------------------

/** Who is acting: the signed-in admin. */
export interface Actor {
  email: string;
  role: AdminRole;
}

export interface AllowlistEntry {
  email: string;
  role: AdminRole;
  addedBy: string | null;
  addedAt: Date;
  /** From their Google profile, once they have signed in. */
  name: string | null;
  image: string | null;
}

const LAST_OWNER = "There must always be at least one Owner. Make someone else an Owner first.";

function requireOwner(actor: Actor) {
  if (actor.role !== "owner") throw new ForbiddenError("Only Owners can manage who has access.");
}

/**
 * True while there is more than one Owner. The owner rows are locked, so two
 * Owners demoting or removing each other at the same moment can't both succeed.
 */
const otherOwnersRemain = sql`(select count(*) from (select 1 from ${admins} where ${admins.role} = 'owner' for update) as owners) > 1`;

export async function listAdmins({ db }: Pick<AdminsDeps, "db">, actor: Actor): Promise<AllowlistEntry[]> {
  requireOwner(actor);
  return db
    .select({
      email: admins.email,
      role: admins.role,
      addedBy: admins.addedBy,
      addedAt: admins.addedAt,
      name: users.name,
      image: users.image,
    })
    .from(admins)
    .leftJoin(users, eq(sql`lower(${users.email})`, admins.email))
    .orderBy(desc(sql`${admins.role} = 'owner'`), asc(admins.email));
}

export async function addAdmin({ db }: Pick<AdminsDeps, "db">, actor: Actor, input: unknown): Promise<void> {
  requireOwner(actor);
  const parsed = addAdminSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsOf(parsed.error.issues));

  const { email, role } = parsed.data as { email: string; role: AdminRole };
  const inserted = await db
    .insert(admins)
    .values({ email, role, addedBy: normalizeEmail(actor.email) })
    .onConflictDoNothing()
    .returning({ email: admins.email });
  if (inserted.length === 0) throw new ConflictError(`${email} already has access.`);
}

export async function changeRole(
  { db }: Pick<AdminsDeps, "db">,
  actor: Actor,
  email: string,
  input: unknown,
): Promise<void> {
  requireOwner(actor);
  const parsed = changeRoleSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsOf(parsed.error.issues));
  const role = parsed.data.role as AdminRole;
  const target = normalizeEmail(email);

  const updated = await db
    .update(admins)
    .set({ role })
    .where(and(eq(admins.email, target), or(eq(admins.role, role), ne(admins.role, "owner"), otherOwnersRemain)))
    .returning({ email: admins.email });
  if (updated.length === 0) await explainNoChange(db, target);
}

/** Removes someone from the allowlist and ends their sessions immediately. */
export async function removeAdmin({ db }: Pick<AdminsDeps, "db">, actor: Actor, email: string): Promise<void> {
  requireOwner(actor);
  const target = normalizeEmail(email);

  const deleted = await db
    .delete(admins)
    .where(and(eq(admins.email, target), or(ne(admins.role, "owner"), otherOwnersRemain)))
    .returning({ email: admins.email });
  if (deleted.length === 0) await explainNoChange(db, target);

  const accounts = db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, target));
  await db.delete(sessions).where(inArray(sessions.userId, accounts));
}

/** An update or delete matched nothing: either nobody has that email, or they are the last Owner. */
async function explainNoChange(db: Database, email: string): Promise<never> {
  const [row] = await db.select({ email: admins.email }).from(admins).where(eq(admins.email, email)).limit(1);
  if (!row) throw new NotFoundError(`${email} isn't on the list.`);
  throw new ConflictError(LAST_OWNER);
}

function fieldErrorsOf(issues: { path: PropertyKey[]; message: string }[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "form");
    errors[field] ??= issue.message;
  }
  return errors;
}
