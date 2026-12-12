"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { INQUIRY_STATUSES_LIST, INQUIRY_STATUS_LABELS, type InquiryStatusValue } from "@/lib/inquiry-status";
import { cn } from "@/lib/utils";
import { callApi, isFailure } from "../../api-client";
import { cardClass, selectClass } from "../../styles";

const NEXT_STEP: Record<InquiryStatusValue, { to: InquiryStatusValue; label: string }> = {
  new: { to: "contacted", label: "Mark as contacted" },
  contacted: { to: "closed", label: "Mark as closed" },
  closed: { to: "new", label: "Reopen" },
};

export function InquiryActions({
  id,
  status,
  receivedAt,
  canDelete,
}: {
  id: string;
  status: InquiryStatusValue;
  receivedAt: string;
  canDelete: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const current = INQUIRY_STATUSES_LIST.indexOf(status);

  function changeStatus(next: InquiryStatusValue) {
    startTransition(async () => {
      const result = await callApi(`/api/admin/inquiries/${id}`, { method: "PATCH", body: JSON.stringify({ status: next }) });
      if (isFailure(result)) toast({ title: "Not changed", description: result.error, variant: "destructive" });
      else toast({ title: `Marked as ${INQUIRY_STATUS_LABELS[next].toLowerCase()}` });
      router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await callApi(`/api/admin/inquiries/${id}`, { method: "DELETE" });
      if (isFailure(result)) {
        toast({ title: "Not deleted", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: "Inquiry deleted" });
      router.push("/admin/inquiries");
      router.refresh();
    });
  }

  const next = NEXT_STEP[status];

  return (
    <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-6">
      <section className={cn(cardClass, "p-6")}>
        <h2 className="mb-4 font-display text-lg font-semibold">Status</h2>
        <ol className="mb-5 flex flex-col gap-3">
          {INQUIRY_STATUSES_LIST.map((value, index) => {
            const done = index < current;
            const active = index === current;
            return (
              <li key={value} className="flex items-center gap-3" aria-current={active ? "step" : undefined}>
                <span
                  aria-hidden
                  className={cn(
                    "flex size-7 flex-none items-center justify-center rounded-full border text-xs font-semibold",
                    (done || active) && "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  {done ? <Check className="size-4" strokeWidth={2} /> : index + 1}
                </span>
                <span className="flex flex-col leading-tight">
                  <span className={cn(active ? "font-semibold" : "text-muted-foreground")}>{INQUIRY_STATUS_LABELS[value]}</span>
                  {index === 0 && (
                    <time dateTime={receivedAt} className="text-xs text-muted-foreground">
                      {new Date(receivedAt).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </time>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
        <Button
          className="h-11 w-full"
          variant={status === "closed" ? "secondary" : "default"}
          disabled={pending}
          onClick={() => changeStatus(next.to)}
        >
          {next.label}
        </Button>
        <label className="mt-4 flex flex-col gap-1 text-xs font-medium text-muted-foreground">
          Set status directly
          <select
            className={`${selectClass} h-11 text-sm text-foreground`}
            value={status}
            disabled={pending}
            onChange={(event) => changeStatus(event.target.value as InquiryStatusValue)}
          >
            {INQUIRY_STATUSES_LIST.map((value) => (
              <option key={value} value={value}>
                {INQUIRY_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
      </section>

      {canDelete &&
        (confirming ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            Delete for good?
            <Button variant="destructive" className="h-11" disabled={pending} onClick={remove}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
            <Button variant="secondary" className="h-11" disabled={pending} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button variant="destructive" className="h-11" disabled={pending} onClick={() => setConfirming(true)}>
            Delete inquiry
          </Button>
        ))}
    </div>
  );
}
