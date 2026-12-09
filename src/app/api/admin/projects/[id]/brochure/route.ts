import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readUpload } from "@/server/http/upload";
import { removeProjectBrochure, setProjectBrochure } from "@/server/services/project-media";

type Params = { id: string };

/** The body is the brochure PDF. Replaces any previous brochure. */
export const PUT = adminRoute<Params>(async (request, { params, session }) => {
  const { id } = await params;
  return Response.json(await setProjectBrochure(projectAdminDeps(), session, id, await readUpload(request, "brochure")));
});

export const DELETE = adminRoute<Params>(async (_request, { params, session }) => {
  await removeProjectBrochure(projectAdminDeps(), session, (await params).id);
  return new Response(null, { status: 204 });
});
