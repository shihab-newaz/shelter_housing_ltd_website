import { and, asc, desc, eq, ne, or, sql } from "drizzle-orm";
import { addAdminSchema, changeRoleSchema, firstOwnerSchema, setPasswordSchema, type AddAdminInput } from "@/lib/admin-access";
import type { Actor } from "@/server/auth/actor";
import { hashPasswordSql } from "@/server/auth/password";
import type { Database } from "@/server/db";
import { atomic, isUniqueViolation } from "@/server/db/atomic";
import { accounts, admins, sessions, users, type AdminRole } from "@/server/db/schema";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "@/server/errors";

export interface AdminsDeps {
  db: Database;
}

export type AccessDecision = { allowed: true; role: AdminRole } | { allowed: false };

/** Allowlist emails are compared lowercase and trimmed. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** The role of an allowlisted email, or null if it is not on the allowlist. */
export async function getRole({ db }: AdminsDeps, email: string | null | undefined): Promise<AdminRole | null> {
  if (!email?.trim()) return null;
  const [row] = await db
    .select({ role: admins.role })
    .from(admins)
    .where(eq(admins.email, normalizeEmail(email)))
    .limit(1);
  return row?.role ?? null;
}

/**
 * Decides whether a session may be created for a stored user: they must still
 * be on the allowlist. The last check before anyone gets a session cookie.
 */
export async function checkSessionUser(deps: AdminsDeps, userId: string): Promise<AccessDecision> {
  const [user] = await deps.db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
  const role = await getRole(deps, user?.email);
  return role ? { allowed: true, role } : { allowed: false };
}

// ---------------------------------------------------------------------------
// Accounts. Each admin is an allowlist row, a Better Auth user and a
// "credential" account holding their bcrypt password hash (made by Postgres).
// ---------------------------------------------------------------------------

export type { Actor };

export interface AllowlistEntry {
  email: string;
  role: AdminRole;
  addedBy: string | null;
  addedAt: Date;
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

/** The statements that create someone's allowlist entry, user and password, in one batch. */
function createAccount(db: Database, person: AddAdminInput, addedBy: string | null) {
  const userId = crypto.randomUUID();
  return atomic(db, (q) => [
    // A user left over from earlier (e.g. before sign-in changed) would block the new one.
    q.delete(users).where(eq(sql`lower(${users.email})`, person.email)),
    q.insert(admins).values({ email: person.email, role: person.role, addedBy }),
    q.insert(users).values({ id: userId, name: person.name, email: person.email, emailVerified: true }),
    q.insert(accounts).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: hashPasswordSql(person.password),
    }),
  ]);
}

function parse<T>(schema: { safeParse(input: unknown): { success: boolean; data?: unknown; error?: { issues: { path: PropertyKey[]; message: string }[] } } }, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsOf(parsed.error.issues));
  return parsed.data as T;
}

/**
 * Creates the first Owner (`npm run admin:create-owner`). Refused once any
 * Owner exists: after that, Owners add people on the Team page.
 */
export async function createFirstOwner({ db }: AdminsDeps, input: unknown): Promise<{ email: string }> {
  const person = parse<Omit<AddAdminInput, "role">>(firstOwnerSchema, input);
  const [anyOwner] = await db.select({ email: admins.email }).from(admins).where(eq(admins.role, "owner")).limit(1);
  if (anyOwner) throw new ConflictError("An Owner already exists. Owners add everyone else on the Team page.");
  await createAccount(db, { ...person, role: "owner" }, null);
  return { email: person.email };
}

export async function listAdmins({ db }: AdminsDeps, actor: Actor): Promise<AllowlistEntry[]> {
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

/** An Owner adds someone with a starting password, which they pass on and the person can change. */
export async function addAdmin({ db }: AdminsDeps, actor: Actor, input: unknown): Promise<void> {
  requireOwner(actor);
  const person = parse<AddAdminInput>(addAdminSchema, input);
  const taken = () => new ConflictError(`${person.email} already has access.`);
  if (await getRole({ db }, person.email)) throw taken();
  try {
    await createAccount(db, person, normalizeEmail(actor.email));
  } catch (error) {
    if (isUniqueViolation(error)) throw taken();
    throw error;
  }
}

/** An Owner sets a new password for someone (they forgot theirs), signing them out everywhere. */
export async function setPassword({ db }: AdminsDeps, actor: Actor, email: string, input: unknown): Promise<void> {
  requireOwner(actor);
  const { password } = parse<{ password: string }>(setPasswordSchema, input);
  const target = normalizeEmail(email);
  const [user] = await db.select({ id: users.id }).from(users).where(eq(sql`lower(${users.email})`, target)).limit(1);
  if (!user || !(await getRole({ db }, target))) throw new NotFoundError(`${target} isn't on the list.`);

  await atomic(db, (q) => [
    q
      .update(accounts)
      .set({ password: hashPasswordSql(password) })
      .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, "credential"))),
    q.delete(sessions).where(eq(sessions.userId, user.id)),
  ]);
}

export async function changeRole({ db }: AdminsDeps, actor: Actor, email: string, input: unknown): Promise<void> {
  requireOwner(actor);
  const { role } = parse<{ role: AdminRole }>(changeRoleSchema, input);
  const target = normalizeEmail(email);

  const updated = await db
    .update(admins)
    .set({ role })
    .where(and(eq(admins.email, target), or(eq(admins.role, role), ne(admins.role, "owner"), otherOwnersRemain)))
    .returning({ email: admins.email });
  if (updated.length === 0) await explainNoChange(db, target);
}

/** Removes someone: their allowlist entry, account and password go, and their sessions end immediately. */
export async function removeAdmin({ db }: AdminsDeps, actor: Actor, email: string): Promise<void> {
  requireOwner(actor);
  const target = normalizeEmail(email);

  const deleted = await db
    .delete(admins)
    .where(and(eq(admins.email, target), or(ne(admins.role, "owner"), otherOwnersRemain)))
    .returning({ email: admins.email });
  if (deleted.length === 0) await explainNoChange(db, target);

  // Cascades to their sessions and password.
  await db.delete(users).where(eq(sql`lower(${users.email})`, target));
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
