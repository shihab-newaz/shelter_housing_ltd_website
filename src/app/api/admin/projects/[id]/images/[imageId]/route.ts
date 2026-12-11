import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { removeProjectImage } from "@/server/services/project-media";

export const DELETE = adminRoute<{ id: string; imageId: string }>(async (_request, { params, session }) => {
  const { id, imageId } = await params;
  await removeProjectImage(projectAdminDeps(), session, id, imageId);
  return new Response(null, { status: 204 });
});
