import { adminRoute } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { listAudit } from "@/server/services/audit";

/** Activity, newest first. ?before=<ISO time of the last entry> for the next page. */
export const GET = adminRoute(async (request, { session }) => {
  const before = new URL(request.url).searchParams.get("before");
  const date = before ? new Date(before) : undefined;
  return Response.json(
    await listAudit({ db: getDb() }, session, { before: date && !Number.isNaN(date.getTime()) ? date : undefined }),
  );
});
