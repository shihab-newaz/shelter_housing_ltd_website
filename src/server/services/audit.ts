import { desc, lt } from "drizzle-orm";
import { requireActor, type Actor } from "@/server/auth/actor";
import type { Database } from "@/server/db";
import { auditLog, type AuditAction, type AuditEntity, type AuditRow } from "@/server/db/schema";

export interface AuditEntryInput {
  action: AuditAction;
  entityType: AuditEntity;
  entityId: string | null;
  entityLabel: string;
  changedFields?: string[];
}

/** The insert for one audit entry, to run in the same batch as the change it records. */
export function auditInsert(q: Database, actor: Actor, entry: AuditEntryInput) {
  return q.insert(auditLog).values({
    actorEmail: actor.email.toLowerCase(),
    action: entry.action,
    entityType: entry.entityType,
    entityId: entry.entityId,
    entityLabel: entry.entityLabel,
    changedFields: entry.changedFields ?? null,
  });
}

/** Activity, newest first. Pass the last entry's `at` as `before` for the next page. */
export async function listAudit(
  { db }: { db: Database },
  actor: Actor | null,
  { limit = 50, before }: { limit?: number; before?: Date } = {},
): Promise<AuditRow[]> {
  requireActor(actor);
  return db
    .select()
    .from(auditLog)
    .where(before ? lt(auditLog.at, before) : undefined)
    .orderBy(desc(auditLog.at), desc(auditLog.id))
    .limit(Math.min(Math.max(limit, 1), 200));
}
