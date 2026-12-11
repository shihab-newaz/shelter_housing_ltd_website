import { adminRoute } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { readJson } from "@/server/http/json";
import { setPassword } from "@/server/services/admins";

/** An Owner sets a new password for someone: { password }. Signs them out everywhere. */
export const PUT = adminRoute<{ email: string }>(
  async (request, { params, session }) => {
    const { email } = await params;
    let target = email;
    try {
      target = decodeURIComponent(email);
    } catch {
      // Already decoded.
    }
    await setPassword({ db: getDb() }, session, target, await readJson(request));
    return Response.json({ ok: true });
  },
  { role: "owner" },
);
