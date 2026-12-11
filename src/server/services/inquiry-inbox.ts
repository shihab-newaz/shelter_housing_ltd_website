import { and, count, desc, eq, lt } from "drizzle-orm";
import { z } from "zod";
import { INQUIRY_STATUSES_LIST } from "@/lib/inquiry-status";
import { requireActor, type Actor } from "@/server/auth/actor";
import type { Database } from "@/server/db";
import { inquiries, type InquiryRow, type InquiryStatus } from "@/server/db/schema";
import { NotFoundError, ValidationError } from "@/server/errors";

const statusSchema = z.object({ status: z.enum(INQUIRY_STATUSES_LIST, { error: "Choose new, contacted or closed" }) });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Newest first, optionally one status. Pass the last row's `receivedAt` as `before` for the next page. */
export async function listInquiries(
  { db }: { db: Database },
  actor: Actor | null,
  { status, limit = 50, before }: { status?: InquiryStatus; limit?: number; before?: Date } = {},
): Promise<InquiryRow[]> {
  requireActor(actor);
  return db
    .select()
    .from(inquiries)
    .where(and(status ? eq(inquiries.status, status) : undefined, before ? lt(inquiries.receivedAt, before) : undefined))
    .orderBy(desc(inquiries.receivedAt), desc(inquiries.id))
    .limit(Math.min(Math.max(limit, 1), 200));
}

/** How many inquiries have each status, for the filter tabs and the overview. */
export async function countInquiriesByStatus({ db }: { db: Database }, actor: Actor | null): Promise<Record<InquiryStatus, number>> {
  requireActor(actor);
  const rows = await db.select({ status: inquiries.status, n: count() }).from(inquiries).groupBy(inquiries.status);
  const counts: Record<InquiryStatus, number> = { new: 0, contacted: 0, closed: 0 };
  for (const row of rows) counts[row.status] = Number(row.n);
  return counts;
}

export async function getInquiry({ db }: { db: Database }, actor: Actor | null, id: string): Promise<InquiryRow> {
  requireActor(actor);
  const [row] = UUID.test(id) ? await db.select().from(inquiries).where(eq(inquiries.id, id)).limit(1) : [];
  if (!row) throw new NotFoundError("That inquiry doesn't exist. It may have been deleted.");
  return row;
}

/** Admins and Owners can move an inquiry between new, contacted and closed. */
export async function setInquiryStatus(
  { db }: { db: Database },
  actor: Actor | null,
  id: string,
  input: unknown,
): Promise<void> {
  requireActor(actor);
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) throw new ValidationError({ status: parsed.error.issues[0].message });

  const updated = UUID.test(id)
    ? await db
        .update(inquiries)
        .set({ status: parsed.data.status as InquiryStatus })
        .where(eq(inquiries.id, id))
        .returning({ id: inquiries.id })
    : [];
  if (updated.length === 0) throw new NotFoundError("That inquiry doesn't exist. It may have been deleted.");
}

/** Only Owners can delete: leads must not disappear by accident. */
export async function deleteInquiry({ db }: { db: Database }, actor: Actor | null, id: string): Promise<void> {
  requireActor(actor, "owner");
  const deleted = UUID.test(id)
    ? await db.delete(inquiries).where(eq(inquiries.id, id)).returning({ id: inquiries.id })
    : [];
  if (deleted.length === 0) throw new NotFoundError("That inquiry doesn't exist. It may have been deleted.");
}
