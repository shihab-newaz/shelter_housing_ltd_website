import type { Metadata } from "next";
import { requireAdmin } from "@/server/auth/session";
import { TestimonialForm } from "../testimonial-form";

export const metadata: Metadata = { title: "New testimonial" };

export default async function NewTestimonialPage() {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-semibold">New testimonial</h1>
      <TestimonialForm initial={{ quote: "", author: "", role: "" }} />
    </div>
  );
}
