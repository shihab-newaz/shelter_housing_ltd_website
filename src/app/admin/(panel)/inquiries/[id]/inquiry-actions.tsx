"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { INQUIRY_STATUSES_LIST, INQUIRY_STATUS_LABELS, type InquiryStatusValue } from "@/lib/inquiry-status";
import { callApi, isFailure } from "../../api-client";
import { selectClass } from "../../styles";

export function InquiryActions({ id, status, canDelete }: { id: string; status: InquiryStatusValue; canDelete: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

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

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="inquiry-status" className="text-sm text-muted-foreground">
        Status
      </label>
      <select
        id="inquiry-status"
        className={`${selectClass} h-10`}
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
      {canDelete &&
        (confirming ? (
          <span className="inline-flex items-center gap-2 text-sm">
            Delete for good?
            <Button variant="destructive" size="sm" disabled={pending} onClick={remove}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
            <Button variant="ghost" size="sm" disabled={pending} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </span>
        ) : (
          <Button variant="ghost" className="text-destructive" disabled={pending} onClick={() => setConfirming(true)}>
            Delete
          </Button>
        ))}
    </div>
  );
}
