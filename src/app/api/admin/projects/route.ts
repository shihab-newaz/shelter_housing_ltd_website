import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readJson } from "@/server/http/json";
import { createProject, listAllProjects } from "@/server/services/project-admin";

/** Every project, drafts included, in display order. */
export const GET = adminRoute(async (_request, { session }) => Response.json(await listAllProjects(projectAdminDeps(), session)));

/** Creates a draft. */
export const POST = adminRoute(async (request, { session }) =>
  Response.json(await createProject(projectAdminDeps(), session, await readJson(request)), { status: 201 }),
);
