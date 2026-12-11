import { adminRoute } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { readJson } from "@/server/http/json";
import { changeRole, removeAdmin } from "@/server/services/admins";

type Params = { email: string };

/** Next may hand over the segment still percent-encoded (e.g. %40 for @). */
function emailFrom(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Changes someone's role: { role }. */
export const PATCH = adminRoute<Params>(
  async (request, { params, session }) => {
    const { email } = await params;
    await changeRole({ db: getDb() }, session, emailFrom(email), await readJson(request));
    return Response.json({ ok: true });
  },
  { role: "owner" },
);

/** Removes someone and ends their sessions. */
export const DELETE = adminRoute<Params>(
  async (_request, { params, session }) => {
    const { email } = await params;
    await removeAdmin({ db: getDb() }, session, emailFrom(email));
    return new Response(null, { status: 204 });
  },
  { role: "owner" },
);
