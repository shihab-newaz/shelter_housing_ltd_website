import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "@/auth";
import { getDb } from "@/server/db";
import type { AdminRole } from "@/server/db/schema";
import { loadAdminSession } from "./better-auth";
import { hasRole, withAdmin, type AdminRouteContext, type AdminSession } from "./guard";

/**
 * The signed-in admin, or null if signed out or no longer on the allowlist.
 * Cached per request, so layouts and pages can all call it.
 */
export const getAdminSession = cache(
  async (): Promise<AdminSession | null> =>
    loadAdminSession({ auth: getAuth(), db: getDb() }, await headers()),
);

/** For admin pages: sends signed-out visitors to sign in, and the wrong role back to the overview. */
export async function requireAdmin(role: AdminRole = "admin"): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/sign-in");
  if (!hasRole(session, role)) redirect("/admin");
  return session;
}

/** For `/api/admin/*` route handlers. */
export function adminRoute<P = Record<string, never>>(
  handler: (request: Request, context: AdminRouteContext<P>) => Promise<Response>,
  options?: { role?: AdminRole },
) {
  return withAdmin<P>(getAdminSession, handler, options);
}
