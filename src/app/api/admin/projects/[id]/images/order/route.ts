import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { reorderProjectImages } from "@/server/services/project-media";

/** { ids: [...every photo id of the project, in the new order] } */
export const PUT = adminRoute<{ id: string }>(async (request, { params, session }) => {
  await reorderProjectImages(projectAdminDeps(), session, (await params).id, await readJson(request));
  return Response.json({ ok: true });
});
