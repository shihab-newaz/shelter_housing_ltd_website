import type { Metadata } from "next";
import Link from "next/link";
import { INQUIRY_STATUSES_LIST, INQUIRY_STATUS_LABELS, type InquiryStatusValue } from "@/lib/inquiry-status";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { countInquiriesByStatus, listInquiries } from "@/server/services/inquiry-inbox";
import { cardClass } from "../styles";
import { StatusBadge, formatReceived } from "./inquiry-ui";

export const metadata: Metadata = { title: "Inquiries" };

const PAGE_SIZE = 50;

export default async function InquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; before?: string }>;
}) {
  const session = await requireAdmin();
  const params = await searchParams;
  const status = (INQUIRY_STATUSES_LIST as readonly string[]).includes(params.status)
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
  const total = counts.new + counts.contacted + counts.closed;

  const tabs: { label: string; href: string; active: boolean; count: number }[] = [
    { label: "All", href: "/admin/inquiries", active: !status, count: total },
    ...INQUIRY_STATUSES_LIST.map((value) => ({
      label: INQUIRY_STATUS_LABELS[value],
      href: `/admin/inquiries?status=${value}`,
      active: status === value,
      count: counts[value],
    })),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold">Inquiries</h1>
        <p className="mt-1 text-muted-foreground">Messages from the website&apos;s contact form, newest first.</p>
      </div>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-1 text-sm">
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            href={tab.href}
            aria-current={tab.active ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 hover:bg-muted",
              tab.active ? "bg-background font-medium shadow-card" : "text-muted-foreground",
            )}
          >
            {tab.label} <span className="text-muted-foreground">{tab.count}</span>
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className={cn(cardClass, "p-10 text-center text-muted-foreground")}>
          {status ? `No ${INQUIRY_STATUS_LABELS[status].toLowerCase()} inquiries.` : "No inquiries yet."}
        </div>
      ) : (
        <ul className={cn(cardClass, "divide-y")}>
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/admin/inquiries/${row.id}`}
                className="grid gap-1 px-4 py-3 text-sm hover:bg-muted/50 sm:grid-cols-[1fr_auto] sm:gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={cn("truncate", row.status === "new" && "font-semibold")}>{row.name}</span>
                    <StatusBadge status={row.status} />
                  </div>
                  <div className="truncate text-muted-foreground">
                    {row.email}
                    {row.phone ? ` · ${row.phone}` : ""} · {row.message}
                  </div>
                </div>
                <time dateTime={row.receivedAt.toISOString()} className="whitespace-nowrap text-muted-foreground">
                  {formatReceived(row.receivedAt)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {rows.length === PAGE_SIZE && (
        <Link
          href={`/admin/inquiries?${new URLSearchParams({
            ...(status ? { status } : {}),
            before: rows[rows.length - 1].receivedAt.toISOString(),
          })}`}
          className="text-sm text-primary underline"
        >
          Older inquiries
        </Link>
      )}
    </div>
  );
}
