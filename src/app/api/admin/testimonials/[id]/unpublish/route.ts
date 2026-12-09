import { testimonialsDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { unpublishTestimonial } from "@/server/services/testimonials";

export const POST = adminRoute<{ id: string }>(async (_request, { params, session }) => {
  await unpublishTestimonial(testimonialsDeps(), session, (await params).id);
  return Response.json({ ok: true });
});
