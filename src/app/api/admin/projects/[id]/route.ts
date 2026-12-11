import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { deleteProject, getProjectForEdit, updateProject } from "@/server/services/project-admin";

type Params = { id: string };

export const GET = adminRoute<Params>(async (_request, { params, session }) =>
  Response.json(await getProjectForEdit(projectAdminDeps(), session, (await params).id)),
);

/** Saves the whole form. */
export const PUT = adminRoute<Params>(async (request, { params, session }) =>
  Response.json(await updateProject(projectAdminDeps(), session, (await params).id, await readJson(request))),
);

export const DELETE = adminRoute<Params>(async (_request, { params, session }) => {
  await deleteProject(projectAdminDeps(), session, (await params).id);
  return new Response(null, { status: 204 });
});
