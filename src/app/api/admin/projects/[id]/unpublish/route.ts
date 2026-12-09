import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { unpublishProject } from "@/server/services/project-admin";

export const POST = adminRoute<{ id: string }>(async (_request, { params, session }) => {
  await unpublishProject(projectAdminDeps(), session, (await params).id);
  return Response.json({ ok: true });
});
