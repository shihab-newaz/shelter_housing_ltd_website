import { testimonialsDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { deleteTestimonial, getTestimonial, updateTestimonial } from "@/server/services/testimonials";

type Params = { id: string };

export const GET = adminRoute<Params>(async (_request, { params, session }) =>
  Response.json(await getTestimonial(testimonialsDeps(), session, (await params).id)),
);

export const PUT = adminRoute<Params>(async (request, { params, session }) => {
  await updateTestimonial(testimonialsDeps(), session, (await params).id, await readJson(request));
  return Response.json({ ok: true });
});

export const DELETE = adminRoute<Params>(async (_request, { params, session }) => {
  await deleteTestimonial(testimonialsDeps(), session, (await params).id);
  return new Response(null, { status: 204 });
});
