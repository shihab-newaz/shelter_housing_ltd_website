import { testimonialsDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { createTestimonial, listAllTestimonials } from "@/server/services/testimonials";

export const GET = adminRoute(async (_request, { session }) => Response.json(await listAllTestimonials(testimonialsDeps(), session)));

/** Creates a draft: { quote, author, role }. */
export const POST = adminRoute(async (request, { session }) =>
  Response.json(await createTestimonial(testimonialsDeps(), session, await readJson(request)), { status: 201 }),
);
