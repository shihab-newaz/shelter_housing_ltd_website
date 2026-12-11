import { INQUIRY_STATUSES_LIST, type InquiryStatusValue } from "@/lib/inquiry-status";
import { adminRoute } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { listInquiries } from "@/server/services/inquiry-inbox";

/** Newest first. ?status=new|contacted|closed, ?before=<ISO receivedAt of the last row>. */
export const GET = adminRoute(async (request, { session }) => {
  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const before = params.get("before") ? new Date(params.get("before")!) : undefined;
  return Response.json(
    await listInquiries({ db: getDb() }, session, {
      status: (INQUIRY_STATUSES_LIST as readonly string[]).includes(status) ? (status as InquiryStatusValue) : undefined,
      before: before && !Number.isNaN(before.getTime()) ? before : undefined,
    }),
  );
});
