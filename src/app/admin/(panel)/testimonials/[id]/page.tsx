import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { testimonialsDeps } from "@/server/app-deps";
import { requireAdmin } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { getTestimonial } from "@/server/services/testimonials";
import { Crumb } from "../../_shell/crumb";
import { PublishBadge } from "../../publish-badge";
import { TestimonialForm } from "../testimonial-form";

export const metadata: Metadata = { title: "Edit testimonial" };

export default async function EditTestimonialPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdmin();
  const { id } = await params;
  const testimonial = await getTestimonial(testimonialsDeps(), session, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });

  return (
    <div className="space-y-6">
      <Crumb label={testimonial.author} />
      <div>
        <Link href="/admin/testimonials" className="text-sm text-muted-foreground hover:underline">
          ← Testimonials
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-semibold">{testimonial.author}</h1>
          <PublishBadge published={testimonial.published} />
        </div>
      </div>
      <TestimonialForm
        key={testimonial.updatedAt.toISOString()}
        id={testimonial.id}
        published={testimonial.published}
        initial={{ quote: testimonial.quote, author: testimonial.author, role: testimonial.role ?? "" }}
      />
    </div>
  );
}
