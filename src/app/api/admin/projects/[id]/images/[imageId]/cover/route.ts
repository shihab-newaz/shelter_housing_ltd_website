import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { setProjectCover } from "@/server/services/project-media";

export const POST = adminRoute<{ id: string; imageId: string }>(async (_request, { params, session }) => {
  const { id, imageId } = await params;
  await setProjectCover(projectAdminDeps(), session, id, imageId);
  return Response.json({ ok: true });
});
