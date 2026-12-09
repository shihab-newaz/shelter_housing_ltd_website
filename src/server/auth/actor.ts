import type { AdminRole } from "@/server/db/schema";
import { ForbiddenError } from "@/server/errors";

/** Who is acting: the signed-in admin (an AdminSession satisfies this). */
export interface Actor {
  email: string;
  role: AdminRole;
}

/** Services call this first: anonymous callers can't change anything. */
export function requireActor(actor: Actor | null | undefined, role: AdminRole = "admin"): Actor {
  if (!actor?.email || !actor.role) throw new ForbiddenError("Sign in to do that.");
  if (role === "owner" && actor.role !== "owner") throw new ForbiddenError("Only Owners can do that.");
  return actor;
}
