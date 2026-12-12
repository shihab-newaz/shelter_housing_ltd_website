"use client";

import { useRouter } from "next/navigation";
import { INQUIRY_STATUSES_LIST, INQUIRY_STATUS_LABELS, type InquiryStatusValue } from "@/lib/inquiry-status";
import { selectClass } from "../styles";

export function StatusFilter({ status, counts }: { status: InquiryStatusValue | undefined; counts: Record<InquiryStatusValue, number> }) {
  const router = useRouter();
  const total = counts.new + counts.contacted + counts.closed;
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
      Status
      <select
        className={`${selectClass} h-11 min-w-48 text-sm text-foreground`}
        value={status ?? ""}
        onChange={(event) => router.push(event.target.value ? `/admin/inquiries?status=${event.target.value}` : "/admin/inquiries")}
      >
        <option value="">All statuses ({total})</option>
        {INQUIRY_STATUSES_LIST.map((value) => (
          <option key={value} value={value}>
            {INQUIRY_STATUS_LABELS[value]} ({counts[value]})
          </option>
        ))}
      </select>
    </label>
  );
}
