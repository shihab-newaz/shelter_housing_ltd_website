import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import type { AuditRow } from "@/server/db/schema";
import { listAudit } from "@/server/services/audit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DataTable, Dash, THead, Td, Th, Tr } from "../data-table";
import { PageHeader } from "../page-header";
import { cardClass } from "../styles";

export const metadata: Metadata = { title: "Activity" };

const PAGE_SIZE = 50;

/** Past-tense label and the colour of the dot beside it. */
const ACTIONS: Record<AuditRow["action"], { label: string; dot: string }> = {
  create: { label: "Created", dot: "bg-sage" },
  update: { label: "Edited", dot: "bg-muted-foreground" },
  publish: { label: "Published", dot: "bg-primary" },
  unpublish: { label: "Unpublished", dot: "bg-gold" },
  reorder: { label: "Reordered", dot: "bg-muted-foreground" },
  delete: { label: "Deleted", dot: "bg-destructive" },
};

const ENTITY_LABELS: Record<AuditRow["entityType"], string> = { project: "Project", testimonial: "Testimonial" };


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
      <PageHeader
        title="Activity"
        description="Every change to projects and testimonials, newest first. This list can’t be edited. Times are shown in Asia/Dhaka."
      />

      {entries.length === 0 ? (
        <p className={cn(cardClass, "p-10 text-center text-muted-foreground")}>No activity yet.</p>
      ) : (
        <DataTable
          summary={
            <>
              Showing <strong className="font-semibold text-foreground">{entries.length}</strong> {entries.length === 1 ? "entry" : "entries"}
            </>
          }
          footer={
            (beforeDate || entries.length === PAGE_SIZE) && (
              <>
                <span>
                  {beforeDate && (
                    <Button variant="secondary" asChild>
                      <Link href="/admin/activity">Newest</Link>
                    </Button>
                  )}
                </span>
                {entries.length === PAGE_SIZE && (
                  <Button variant="secondary" asChild>
                    <Link href={`/admin/activity?before=${encodeURIComponent(entries[entries.length - 1].at.toISOString())}`}>Older</Link>
                  </Button>
                )}
              </>
            )
          }
        >
          <THead>
            <Th>Time</Th>
            <Th>User</Th>
            <Th>Action</Th>
            <Th>Type</Th>
            <Th>Name</Th>
            <Th>Changes</Th>
          </THead>
          <tbody>
            {entries.map((entry) => {
              const action = ACTIONS[entry.action];
              const changes = entry.changedFields?.map((field) => FIELD_LABELS[field] ?? field).join(", ");
              return (
                <Tr key={entry.id}>
                  <Td className="whitespace-nowrap text-muted-foreground">
                    <time dateTime={entry.at.toISOString()}>
                      {entry.at.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}
                    </time>
                  </Td>
                  <Td className="whitespace-nowrap">{entry.actorEmail}</Td>
                  <Td className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <span aria-hidden className={cn("size-2 rounded-full", action.dot)} />
                      {action.label}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap">{entry.action === "reorder" ? <Dash /> : ENTITY_LABELS[entry.entityType]}</Td>
                  <Td className="max-w-[16rem] truncate font-medium" title={entry.entityLabel}>
                    {entry.action === "reorder" ? `All ${entry.entityType}s` : entry.entityLabel}
                  </Td>
                  <Td className="max-w-[16rem] truncate text-muted-foreground" title={changes}>
                    {changes || <Dash />}
                  </Td>
                </Tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
