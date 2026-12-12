"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { callApi, isFailure } from "../api-client";
import { DataTable, Dash, THead, Td, Th, Tr, rowLinkClass } from "../data-table";
import { PublishBadge } from "../publish-badge";
import { cardClass } from "../styles";

export interface TestimonialListItem {
  id: string;
  quote: string;
  author: string;
  role: string | null;
  published: boolean;
}

export function TestimonialsTable({ rows: initial }: { rows: TestimonialListItem[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [rows, setRows] = useState(initial);
  const [source, setSource] = useState(initial);
  if (source !== initial) {
    setSource(initial);
    setRows(initial);
  }

  function act(path: string, init: RequestInit, done?: string) {
    startTransition(async () => {
      const result = await callApi(path, init);
      if (isFailure(result)) toast({ title: "Not saved", description: result.error, variant: "destructive" });
      else if (done) toast({ title: done });
      router.refresh();
    });
  }

  function move(index: number, by: -1 | 1) {
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setRows(next);
    act("/api/admin/testimonials/order", { method: "PUT", body: JSON.stringify({ ids: next.map((row) => row.id) }) });
  }

  if (rows.length === 0) {
    return (
      <div className={cn(cardClass, "p-10 text-center text-muted-foreground")}>
        No testimonials yet. <Link href="/admin/testimonials/new" className="text-primary underline">Add one</Link>.
      </div>
    );
  }

  return (
    <DataTable
      summary={
        <>
          <strong className="font-semibold text-foreground">{rows.length}</strong> {rows.length === 1 ? "testimonial" : "testimonials"}, in the order shown on the home page
        </>
      }
    >
      <THead>
        <Th className="w-24">Order</Th>
        <Th>Author</Th>
        <Th>Role</Th>
        <Th>Quote</Th>
        <Th>Status</Th>
        <Th>Publishing</Th>
        <Th srOnly>Actions</Th>
      </THead>
      <tbody>
        {rows.map((row, index) => (
          <Tr key={row.id}>
            <Td>
              <div className="flex gap-1">
                <Button size="icon" variant="secondary" className="h-8 w-8" disabled={pending || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${row.author} up`}>
                  <ArrowUp />
                </Button>
                <Button
                  size="icon"
                  variant="secondary"
                  className="h-8 w-8"
                  disabled={pending || index === rows.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${row.author} down`}
                >
                  <ArrowDown />
                </Button>
              </div>
            </Td>
            <Td className="whitespace-nowrap font-medium">{row.author}</Td>
            <Td className="whitespace-nowrap">{row.role ?? <Dash />}</Td>
            <Td className="max-w-[22rem] truncate text-muted-foreground" title={row.quote}>
              “{row.quote}”
            </Td>
            <Td>
              <PublishBadge published={row.published} />
            </Td>
            <Td>
              <Button
                size="sm"
                variant="secondary"
                disabled={pending}
                onClick={() =>
                  act(
                    `/api/admin/testimonials/${row.id}/${row.published ? "unpublish" : "publish"}`,
                    { method: "POST" },
                    row.published ? `${row.author}'s testimonial is now a draft` : `${row.author}'s testimonial is live`,
                  )
                }
              >
                {row.published ? "Unpublish" : "Publish"}
              </Button>
            </Td>
            <Td className="text-right">
              <Link href={`/admin/testimonials/${row.id}`} className={rowLinkClass} aria-label={`Edit ${row.author}'s testimonial`}>
                Edit
              </Link>
            </Td>
          </Tr>
        ))}
      </tbody>
    </DataTable>
  );
}
