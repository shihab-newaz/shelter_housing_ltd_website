"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { fieldErrorsFrom } from "@/lib/project-form";
import { testimonialInputSchema } from "@/lib/testimonial-form";
import { cn } from "@/lib/utils";
import { callApi, isFailure } from "../api-client";
import { cardClass } from "../styles";

interface Props {
  /** Absent for a new testimonial. */
  id?: string;
  published?: boolean;
  initial: { quote: string; author: string; role: string };
}

export function TestimonialForm({ id, published = false, initial }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const check = testimonialInputSchema.safeParse(values);
    if (!check.success) {
      setErrors(fieldErrorsFrom(check.error.issues));
      return;
    }
    startTransition(async () => {
      const result = await callApi<{ id?: string }>(id ? `/api/admin/testimonials/${id}` : "/api/admin/testimonials", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(values),
      });
      if (isFailure(result)) {
        setErrors(result.fieldErrors ?? {});
        toast({ title: "Not saved", description: result.error, variant: "destructive" });
        return;
      }
      setErrors({});
      toast({ title: "Saved", description: published ? "The home page updates within seconds." : undefined });
      router.push("/admin/testimonials");
      router.refresh();
    });
  }

  function runAction(path: string, init: RequestInit, done: string, then: () => void) {
    startTransition(async () => {
      const result = await callApi(path, init);
      if (isFailure(result)) {
        toast({ title: "Not changed", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: done });
      then();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <div className={cn(cardClass, "space-y-4 p-5")}>
        {id && <div>{published ? <Badge>Published</Badge> : <Badge variant="outline">Draft</Badge>}</div>}
        <div className="space-y-1.5">
          <label htmlFor="quote" className="text-sm font-medium">
            Quote <span className="text-destructive">*</span>
          </label>
          <Textarea id="quote" rows={5} value={values.quote} onChange={(e) => setValues({ ...values, quote: e.target.value })} />
          {errors.quote && <p className="text-sm text-destructive">{errors.quote}</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="author" className="text-sm font-medium">
              Name <span className="text-destructive">*</span>
            </label>
            <Input id="author" value={values.author} onChange={(e) => setValues({ ...values, author: e.target.value })} />
            {errors.author && <p className="text-sm text-destructive">{errors.author}</p>}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="role" className="text-sm font-medium">
              Who they are
            </label>
            <Input
              id="role"
              placeholder="e.g. Bashundhara Residency Owner"
              value={values.role}
              onChange={(e) => setValues({ ...values, role: e.target.value })}
            />
            {errors.role && <p className="text-sm text-destructive">{errors.role}</p>}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : id ? "Save changes" : "Create draft"}
        </Button>
        {id && (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() =>
              runAction(
                `/api/admin/testimonials/${id}/${published ? "unpublish" : "publish"}`,
                { method: "POST" },
                published ? "Unpublished" : "Published",
                () => router.refresh(),
              )
            }
          >
            {published ? "Unpublish" : "Publish"}
          </Button>
        )}
        <Button type="button" variant="ghost" asChild>
          <Link href="/admin/testimonials">Cancel</Link>
        </Button>
        {id &&
          (confirmingDelete ? (
            <span className="ml-auto inline-flex items-center gap-2 text-sm">
              Delete for good?
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={pending}
                onClick={() =>
                  runAction(`/api/admin/testimonials/${id}`, { method: "DELETE" }, "Testimonial deleted", () => {
                    router.push("/admin/testimonials");
                    router.refresh();
                  })
                }
              >
                Delete
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmingDelete(false)}>
                Cancel
              </Button>
            </span>
          ) : (
            <Button type="button" variant="ghost" className="ml-auto text-destructive" onClick={() => setConfirmingDelete(true)}>
              Delete
            </Button>
          ))}
      </div>
    </form>
  );
}
