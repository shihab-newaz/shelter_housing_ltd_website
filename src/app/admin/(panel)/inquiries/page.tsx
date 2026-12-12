import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { INQUIRY_STATUSES_LIST, INQUIRY_STATUS_LABELS, type InquiryStatusValue } from "@/lib/inquiry-status";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { countInquiriesByStatus, listInquiries } from "@/server/services/inquiry-inbox";
import { PageHeader } from "../page-header";
import { DataTable, Dash, THead, Td, Th, Tr, rowLinkClass } from "../data-table";
import { cardClass } from "../styles";
import { StatusBadge, formatReceived } from "./inquiry-ui";
import { StatusFilter } from "./status-filter";

export const metadata: Metadata = { title: "Inquiries" };

const PAGE_SIZE = 50;

export default async function InquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; before?: string }>;
}) {
  const session = await requireAdmin();
  const params = await searchParams;
  const status = (INQUIRY_STATUSES_LIST as readonly string[]).includes(params.status ?? "")
    ? (params.status as InquiryStatusValue)
    : undefined;
  const before = params.before ? new Date(params.before) : undefined;

  const db = getDb();
  const [rows, counts] = await Promise.all([
    listInquiries({ db }, session, {
      status,
      limit: PAGE_SIZE,
      before: before && !Number.isNaN(before.getTime()) ? before : undefined,
    }),
    countInquiriesByStatus({ db }, session),
  ]);
  const matching = status ? counts[status] : counts.new + counts.contacted + counts.closed;
  const newestHref = status ? `/admin/inquiries?status=${status}` : "/admin/inquiries";

  return (
    <div className="space-y-6">
      <PageHeader title="Inquiries" description="Messages from the public site. Times are shown in Asia/Dhaka." />

      <div className={cn(cardClass, "flex flex-wrap items-end gap-4 p-4")}>
        <StatusFilter status={status} counts={counts} />
        {status && (
          <Button variant="secondary" className="h-11" asChild>
            <Link href="/admin/inquiries">Clear filter</Link>
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <p className={cn(cardClass, "p-10 text-center text-muted-foreground")}>
          {status ? `No ${INQUIRY_STATUS_LABELS[status].toLowerCase()} inquiries.` : "No inquiries yet."}
        </p>
      ) : (
        <DataTable
          summary={
            <>
              Showing <strong className="font-semibold text-foreground">{rows.length}</strong> of{" "}
              <strong className="font-semibold text-foreground">{matching}</strong> {status ? `${INQUIRY_STATUS_LABELS[status].toLowerCase()} ` : ""}inquiries, newest first
            </>
          }
          footer={
            (before || rows.length === PAGE_SIZE) && (
              <>
                <span>
                  {before && (
                    <Button variant="secondary" asChild>
                      <Link href={newestHref}>Newest</Link>
                    </Button>
                  )}
                </span>
                {rows.length === PAGE_SIZE && (
                  <Button variant="secondary" asChild>
                    <Link
                      href={`/admin/inquiries?${new URLSearchParams({
                        ...(status ? { status } : {}),
                        before: rows[rows.length - 1].receivedAt.toISOString(),
                      })}`}
                    >
                      Older
                    </Link>
                  </Button>
                )}
              </>
            )
          }
        >
          <THead>
            <Th>Name</Th>
            <Th>Email</Th>
            <Th>Phone</Th>
            <Th>Message</Th>
            <Th>Status</Th>
            <Th>Received</Th>
            <Th srOnly>Actions</Th>
          </THead>
          <tbody>
            {rows.map((row) => (
              <Tr key={row.id}>
                <Td className="whitespace-nowrap font-medium">{row.name}</Td>
                <Td>{row.email}</Td>
                <Td className="whitespace-nowrap">{row.phone ?? <Dash />}</Td>
                <Td className="max-w-[18rem] truncate text-muted-foreground" title={row.message}>
                  {row.message}
                </Td>
                <Td>
                  <StatusBadge status={row.status} />
                </Td>
                <Td className="whitespace-nowrap text-muted-foreground">
                  <time dateTime={row.receivedAt.toISOString()}>{formatReceived(row.receivedAt)}</time>
                </Td>
                <Td className="text-right">
                  <Link href={`/admin/inquiries/${row.id}`} className={rowLinkClass} aria-label={`View inquiry from ${row.name}`}>
                    View
                  </Link>
                </Td>
              </Tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
