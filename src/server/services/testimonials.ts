import { asc, eq, inArray, sql } from "drizzle-orm";
import { fieldErrorsFrom, reorderSchema } from "@/lib/project-form";
import { testimonialInputSchema, type TestimonialInput } from "@/lib/testimonial-form";
import { requireActor, type Actor } from "@/server/auth/actor";
import { testimonialTags } from "@/server/cache-tags";
import type { Database } from "@/server/db";
import { atomic, isUniqueViolation } from "@/server/db/atomic";
import { testimonials, type TestimonialRow } from "@/server/db/schema";
import { ConflictError, NotFoundError, ValidationError } from "@/server/errors";
import { auditInsert } from "./audit";

export interface TestimonialsDeps {
  db: Database;
  revalidate(tags: string[]): void | Promise<void>;
}

export interface PublicTestimonial {
  id: string;
  quote: string;
  author: string;
  role: string | null;
}

const DUPLICATE = "This person already has a testimonial with exactly this quote.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Published testimonials in display order, for the public site. */
export async function listPublishedTestimonials({ db }: { db: Database }): Promise<PublicTestimonial[]> {
  return db
    .select({ id: testimonials.id, quote: testimonials.quote, author: testimonials.author, role: testimonials.role })
    .from(testimonials)
    .where(eq(testimonials.published, true))
    .orderBy(asc(testimonials.sortOrder), asc(testimonials.createdAt));
}

export async function listAllTestimonials({ db }: { db: Database }, actor: Actor | null): Promise<TestimonialRow[]> {
  requireActor(actor);
  return db.select().from(testimonials).orderBy(asc(testimonials.sortOrder), asc(testimonials.createdAt));
}

export async function getTestimonial({ db }: { db: Database }, actor: Actor | null, id: string): Promise<TestimonialRow> {
  requireActor(actor);
  return load(db, id);
}

/** Creates a draft at the end of the list. */
export async function createTestimonial(deps: TestimonialsDeps, actor: Actor | null, input: unknown): Promise<{ id: string }> {
  const who = requireActor(actor);
  const data = parse(input);
  const id = crypto.randomUUID();
  try {
    await atomic(deps.db, (q) => [
      q.insert(testimonials).values({
        ...data,
        id,
        published: false,
        sortOrder: sql`(select coalesce(max(${testimonials.sortOrder}), -1) + 1 from ${testimonials})`,
      }),
      auditInsert(q, who, { action: "create", entityType: "testimonial", entityId: id, entityLabel: data.author }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new ValidationError({ quote: DUPLICATE });
    throw error;
  }
  return { id };
}

export async function updateTestimonial(deps: TestimonialsDeps, actor: Actor | null, id: string, input: unknown): Promise<void> {
  const who = requireActor(actor);
  const existing = await load(deps.db, id);
  const data = parse(input);
  const changed = (["quote", "author", "role"] as const).filter((field) => (existing[field] ?? null) !== data[field]);
  if (changed.length === 0) return;

  try {
    await atomic(deps.db, (q) => [
      q
        .update(testimonials)
        .set({ ...Object.fromEntries(changed.map((field) => [field, data[field]])), updatedAt: sql`now()` })
        .where(eq(testimonials.id, id)),
      auditInsert(q, who, {
        action: "update",
        entityType: "testimonial",
        entityId: id,
        entityLabel: data.author,
        changedFields: [...changed],
      }),
    ]);
  } catch (error) {
    if (isUniqueViolation(error)) throw new ValidationError({ quote: DUPLICATE });
    throw error;
  }
  if (existing.published) await deps.revalidate([testimonialTags.all]);
}

export async function publishTestimonial(deps: TestimonialsDeps, actor: Actor | null, id: string): Promise<void> {
  await setPublished(deps, actor, id, true);
}

export async function unpublishTestimonial(deps: TestimonialsDeps, actor: Actor | null, id: string): Promise<void> {
  await setPublished(deps, actor, id, false);
}

async function setPublished(deps: TestimonialsDeps, actor: Actor | null, id: string, published: boolean) {
  const who = requireActor(actor);
  const existing = await load(deps.db, id);
  if (existing.published === published) return;

  await atomic(deps.db, (q) => [
    q.update(testimonials).set({ published, updatedAt: sql`now()` }).where(eq(testimonials.id, id)),
    auditInsert(q, who, {
      action: published ? "publish" : "unpublish",
      entityType: "testimonial",
      entityId: id,
      entityLabel: existing.author,
    }),
  ]);
  await deps.revalidate([testimonialTags.all]);
}

/** `ids` must list every testimonial exactly once, in the new order. */
export async function reorderTestimonials(deps: TestimonialsDeps, actor: Actor | null, input: unknown): Promise<void> {
  const who = requireActor(actor);
  const parsed = reorderSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsFrom(parsed.error.issues));
  const ids = parsed.data.ids as string[];

  const current = await deps.db.select({ id: testimonials.id }).from(testimonials);
  const known = new Set(current.map((row) => row.id));
  if (new Set(ids).size !== ids.length || ids.length !== known.size || ids.some((id) => !known.has(id))) {
    throw new ConflictError("The list changed while you were reordering. Reload the page and try again.");
  }

  const position = sql.join(
    ids.map((id, index) => sql`when ${id}::uuid then ${index}::int`),
    sql` `,
  );
  await atomic(deps.db, (q) => [
    q
      .update(testimonials)
      .set({ sortOrder: sql`case ${testimonials.id} ${position} end` })
      .where(inArray(testimonials.id, ids)),
    auditInsert(q, who, { action: "reorder", entityType: "testimonial", entityId: null, entityLabel: "Testimonial order" }),
  ]);
  await deps.revalidate([testimonialTags.all]);
}

export async function deleteTestimonial(deps: TestimonialsDeps, actor: Actor | null, id: string): Promise<void> {
  const who = requireActor(actor);
  const existing = await load(deps.db, id);

  await atomic(deps.db, (q) => [
    q.delete(testimonials).where(eq(testimonials.id, id)),
    auditInsert(q, who, { action: "delete", entityType: "testimonial", entityId: id, entityLabel: existing.author }),
  ]);
  if (existing.published) await deps.revalidate([testimonialTags.all]);
}

/** Loads today's hardcoded testimonials as published, in order. Safe to re-run. */
export async function seedTestimonials(
  { db }: { db: Database },
  items: readonly { quote: string; author: string; role?: string | null }[],
): Promise<number> {
  if (items.length === 0) return 0;
  const inserted = await db
    .insert(testimonials)
    .values(
      items.map((item, index) => ({
        quote: item.quote,
        author: item.author,
        role: item.role ?? null,
        published: true,
        sortOrder: index,
      })),
    )
    .onConflictDoNothing({ target: [testimonials.author, testimonials.quote] })
    .returning({ id: testimonials.id });
  return inserted.length;
}

async function load(db: Database, id: string): Promise<TestimonialRow> {
  const [row] = UUID.test(id) ? await db.select().from(testimonials).where(eq(testimonials.id, id)).limit(1) : [];
  if (!row) throw new NotFoundError("That testimonial doesn't exist. It may have been deleted.");
  return row;
}

function parse(input: unknown): TestimonialInput {
  const parsed = testimonialInputSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError(fieldErrorsFrom(parsed.error.issues));
  return parsed.data as TestimonialInput;
}
