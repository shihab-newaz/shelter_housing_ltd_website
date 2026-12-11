import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import type { AuditRow } from "@/server/db/schema";
import { listAudit } from "@/server/services/audit";
import { cn } from "@/lib/utils";
import { cardClass } from "../styles";

export const metadata: Metadata = { title: "Activity" };

const PAGE_SIZE = 50;

const VERBS: Record<AuditRow["action"], string> = {
  create: "created",
  update: "edited",
  publish: "published",
  unpublish: "unpublished",
  reorder: "reordered",
  delete: "deleted",
};

const FIELD_LABELS: Record<string, string> = {
  title: "title",
  slug: "URL",
  location: "location",
  status: "status",
  featured: "featured",
  landArea: "land area",
  buildingHeight: "building height",
  floors: "floors",
  units: "units",
  completionDate: "completion",
  elevator: "elevator",
  parking: "parking",
  fullAddress: "address",
  flatSizes: "flat sizes",
};

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const session = await requireAdmin();
  const { before } = await searchParams;
  const beforeDate = before ? new Date(before) : undefined;
  const entries = await listAudit({ db: getDb() }, session, {
    limit: PAGE_SIZE,
    before: beforeDate && !Number.isNaN(beforeDate.getTime()) ? beforeDate : undefined,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Activity</h1>
        <p className="mt-1 text-muted-foreground">Every change to projects and testimonials, newest first. This list can&apos;t be edited.</p>
      </div>

      {entries.length === 0 ? (
        <div className={cn(cardClass, "p-10 text-center text-muted-foreground")}>No activity yet.</div>
      ) : (
        <ol className={cn(cardClass, "divide-y")}>
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <span>
                <span className="font-medium">{entry.actorEmail}</span> {VERBS[entry.action]}{" "}
                {entry.action === "reorder" ? (
                  "the projects"
                ) : (
                  <>
                    {entry.entityType} <span className="font-medium">{entry.entityLabel}</span>
                  </>
                )}
                {entry.changedFields?.length ? (
                  <span className="text-muted-foreground">
                    {" "}
                    ({entry.changedFields.map((field) => FIELD_LABELS[field] ?? field).join(", ")})
                  </span>
                ) : null}
              </span>
              <time dateTime={entry.at.toISOString()} className="text-muted-foreground">
                {entry.at.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}
              </time>
            </li>
          ))}
        </ol>
      )}

      {entries.length === PAGE_SIZE && (
        <Link
          href={`/admin/activity?before=${encodeURIComponent(entries[entries.length - 1].at.toISOString())}`}
          className="text-sm text-primary underline"
        >
          Older activity
        </Link>
      )}
    </div>
  );
}
