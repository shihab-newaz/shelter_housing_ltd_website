import { Badge } from "@/components/ui/badge";
import { INQUIRY_STATUS_LABELS, type InquiryStatusValue } from "@/lib/inquiry-status";

export function StatusBadge({ status }: { status: InquiryStatusValue }) {
  return (
    <Badge className="rounded" variant={status === "new" ? "default" : status === "contacted" ? "secondary" : "outline"}>
      {INQUIRY_STATUS_LABELS[status]}
    </Badge>
  );
}

export const formatReceived = (date: Date) =>
  date.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });
