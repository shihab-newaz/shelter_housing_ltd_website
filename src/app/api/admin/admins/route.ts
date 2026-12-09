import { adminRoute } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { readJson } from "@/server/http/json";
import { addAdmin, listAdmins } from "@/server/services/admins";

/** The allowlist (Owners only). */
export const GET = adminRoute(async (_request, { session }) => Response.json(await listAdmins({ db: getDb() }, session)), {
  role: "owner",
});

/** Adds someone: { email, role }. */
export const POST = adminRoute(
  async (request, { session }) => {
    await addAdmin({ db: getDb() }, session, await readJson(request));
    return Response.json({ ok: true }, { status: 201 });
  },
  { role: "owner" },
);
