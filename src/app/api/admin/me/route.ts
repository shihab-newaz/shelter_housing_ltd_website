import { adminRoute } from "@/server/auth/session";

/** The signed-in admin: lets the client check its session and role. */
export const GET = adminRoute(async (_request, { session }) =>
  Response.json({ email: session.email, name: session.name, role: session.role }),
);
