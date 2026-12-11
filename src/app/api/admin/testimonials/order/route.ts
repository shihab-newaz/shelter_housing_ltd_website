import { testimonialsDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { reorderTestimonials } from "@/server/services/testimonials";

/** { ids: [...every testimonial id, in the new order] } */
export const PUT = adminRoute(async (request, { session }) => {
  await reorderTestimonials(testimonialsDeps(), session, await readJson(request));
  return Response.json({ ok: true });
});
