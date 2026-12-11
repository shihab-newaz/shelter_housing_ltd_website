import { getAuth } from "@/auth";

/** Better Auth's endpoints: email sign-in, change password, sign-out, session lookup. */
function handler(request: Request): Promise<Response> {
  return getAuth().handler(request);
}

export { handler as GET, handler as POST };
