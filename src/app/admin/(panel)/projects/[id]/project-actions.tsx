"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { callApi, isFailure } from "../../api-client";

export function ProjectActions({ id, title, slug, published }: { id: string; title: string; slug: string; published: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function togglePublished() {
    startTransition(async () => {
      const result = await callApi(`/api/admin/projects/${id}/${published ? "unpublish" : "publish"}`, { method: "POST" });
      if (isFailure(result)) {
        toast({ title: "Not changed", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: published ? "Unpublished" : "Published", description: published ? "It's now a draft." : "It's live on the site." });
      router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await callApi(`/api/admin/projects/${id}`, { method: "DELETE" });
      if (isFailure(result)) {
        toast({ title: "Not deleted", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: `Deleted ${title}` });
      router.push("/admin/projects");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {published && (
        <Button variant="secondary" className="h-11" asChild>
          <a href={`/projects/${slug}`} target="_blank" rel="noreferrer">
            View on site
          </a>
        </Button>
      )}
      {/* Publishing a draft lives in the form's save bar, so it can save pending edits first. */}
      {published && (
        <Button variant="secondary" className="h-11" disabled={pending} onClick={togglePublished}>
          Unpublish
        </Button>
      )}
      {confirmingDelete ? (
        <span className="inline-flex items-center gap-2 text-sm">
          Delete for good?
          <Button variant="destructive" className="h-11" disabled={pending} onClick={remove}>
            {pending ? "Deleting…" : "Delete"}
          </Button>
          <Button variant="secondary" className="h-11" disabled={pending} onClick={() => setConfirmingDelete(false)}>
            Cancel
          </Button>
        </span>
      ) : (
        <Button
          variant="destructive"
          className="h-11"
          disabled={pending}
          onClick={() => setConfirmingDelete(true)}
        >
          Delete
        </Button>
      )}
    </div>
  );
}
