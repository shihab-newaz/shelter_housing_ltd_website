import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { setFeatured } from "@/server/services/project-admin";

/** { featured: boolean } */
export const PUT = adminRoute<{ id: string }>(async (request, { params, session }) => {
  await setFeatured(projectAdminDeps(), session, (await params).id, await readJson(request));
  return Response.json({ ok: true });
});
