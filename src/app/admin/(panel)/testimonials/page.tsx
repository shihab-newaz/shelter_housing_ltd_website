import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { testimonialsDeps } from "@/server/app-deps";
import { requireAdmin } from "@/server/auth/session";
import { listAllTestimonials } from "@/server/services/testimonials";
import { TestimonialsTable } from "./testimonials-table";

export const metadata: Metadata = { title: "Testimonials" };

export default async function TestimonialsPage() {
  const session = await requireAdmin();
  const rows = await listAllTestimonials(testimonialsDeps(), session);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">Testimonials</h1>
          <p className="mt-1 text-muted-foreground">Published testimonials rotate on the home page in this order.</p>
        </div>
        <Button asChild>
          <Link href="/admin/testimonials/new">New testimonial</Link>
        </Button>
      </div>
      <TestimonialsTable
        rows={rows.map((row) => ({ id: row.id, quote: row.quote, author: row.author, role: row.role, published: row.published }))}
      />
    </div>
  );
}
