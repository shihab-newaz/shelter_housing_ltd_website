import { adminRoute } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { readJson } from "@/server/http/json";
import { deleteInquiry, getInquiry, setInquiryStatus } from "@/server/services/inquiry-inbox";

type Params = { id: string };

export const GET = adminRoute<Params>(async (_request, { params, session }) =>
  Response.json(await getInquiry({ db: getDb() }, session, (await params).id)),
);

/** { status: "new" | "contacted" | "closed" } */
export const PATCH = adminRoute<Params>(async (request, { params, session }) => {
  await setInquiryStatus({ db: getDb() }, session, (await params).id, await readJson(request));
  return Response.json({ ok: true });
});

/** Owners only (the service refuses Admins with 403). */
export const DELETE = adminRoute<Params>(async (_request, { params, session }) => {
  await deleteInquiry({ db: getDb() }, session, (await params).id);
  return new Response(null, { status: 204 });
});
