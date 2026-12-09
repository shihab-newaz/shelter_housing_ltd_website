import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { publishProject } from "@/server/services/project-admin";

export const POST = adminRoute<{ id: string }>(async (_request, { params, session }) => {
  await publishProject(projectAdminDeps(), session, (await params).id);
  return Response.json({ ok: true });
});
