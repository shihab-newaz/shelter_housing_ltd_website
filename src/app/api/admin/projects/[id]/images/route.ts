import { projectAdminDeps } from "@/server/app-deps";
import { adminRoute } from "@/server/auth/session";
import { readUpload } from "@/server/http/upload";
import { addProjectImage, listProjectImages } from "@/server/services/project-media";

type Params = { id: string };

export const GET = adminRoute<Params>(async (_request, { params, session }) =>
  Response.json(await listProjectImages(projectAdminDeps(), session, (await params).id)),
);

/** The body is the photo itself (JPEG, PNG or WebP). It is added to the end of the gallery. */
export const POST = adminRoute<Params>(async (request, { params, session }) => {
  const { id } = await params;
  const image = await addProjectImage(projectAdminDeps(), session, id, await readUpload(request, "image"));
  return Response.json(image, { status: 201 });
});
