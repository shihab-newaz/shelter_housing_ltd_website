import type { AdminRole } from "@/server/db/schema";
import { ServiceError } from "@/server/errors";

export { ForbiddenError } from "@/server/errors";

/** A signed-in user who is on the allowlist. */
export interface AdminSession {
  userId: string;
  email: string;
  name: string | null;
  image: string | null;
  role: AdminRole;
}

export type SessionLoader = () => Promise<AdminSession | null>;

/** Owners can do everything Admins can. */
export function hasRole(session: Pick<AdminSession, "role">, required: AdminRole): boolean {
  return required === "admin" || session.role === "owner";
}

export type Authorization = { ok: true; session: AdminSession } | { ok: false; status: 401 | 403 };

export function authorize(session: AdminSession | null, required: AdminRole = "admin"): Authorization {
  if (!session) return { ok: false, status: 401 };
  if (!hasRole(session, required)) return { ok: false, status: 403 };
  return { ok: true, session };
}

export interface AdminRouteContext<P> {
  params: Promise<P>;
  session: AdminSession;
}

type RouteContext<P> = { params: Promise<P> };

/**
 * Wraps an `/api/admin/*` route handler: 401 without an admin session,
 * 403 for the wrong role. A ServiceError thrown by the handler becomes its
 * status (403 forbidden, 404, 409 conflict, 400 with field errors).
 */
export function withAdmin<P = Record<string, never>>(
  loadSession: SessionLoader,
  handler: (request: Request, context: AdminRouteContext<P>) => Promise<Response>,
  { role = "admin" }: { role?: AdminRole } = {},
) {
  return async (request: Request, context: RouteContext<P>): Promise<Response> => {
    const result = authorize(await loadSession(), role);
    if (result.ok === false) {
      return Response.json(
        { error: result.status === 401 ? "Sign in required." : "You do not have permission to do that." },
        { status: result.status },
      );
    }
    try {
      return await handler(request, { params: context.params, session: result.session });
    } catch (error) {
      if (error instanceof ServiceError) {
        return Response.json(
          error.fieldErrors ? { error: error.message, fieldErrors: error.fieldErrors } : { error: error.message },
          { status: error.status },
        );
      }
      throw error;
    }
  };
}
