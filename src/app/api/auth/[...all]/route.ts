import { getAuth } from "@/auth";

/** Better Auth's endpoints: the Google callback, sign-out, session lookup. */
function handler(request: Request): Promise<Response> {
  return getAuth().handler(request);
}

export { handler as GET, handler as POST };
