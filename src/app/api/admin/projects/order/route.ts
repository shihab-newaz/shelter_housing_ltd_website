import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { reorderProjects } from "@/server/services/project-admin";

/** { ids: [...every project id, in the new order] } */
export const PUT = adminRoute(async (request, { session }) => {
  await reorderProjects(projectAdminDeps(), session, await readJson(request));
  return Response.json({ ok: true });
});
