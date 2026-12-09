import { submitInquiry, type InquiriesDeps } from "@/server/services/inquiries";

const MAX_BODY_BYTES = 32 * 1024;

/** POST /api/inquiries: 201 stored (or honeypot), 400 invalid, 403 captcha failed. */
export async function handleInquiryPost(request: Request, deps: InquiriesDeps): Promise<Response> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    return Response.json({ error: "The message is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const result = await submitInquiry(deps, body, { remoteIp: request.headers.get("cf-connecting-ip") });
  if (!("reason" in result)) {
    return Response.json({ message: "Thank you! Your message has been received. We'll be in touch soon." }, { status: 201 });
  }
  if (result.reason === "invalid") {
    return Response.json({ error: "Please fix the highlighted fields.", fieldErrors: result.fieldErrors }, { status: 400 });
  }
  return Response.json(
    { error: "We couldn't verify that you're human. Please complete the check and try again." },
    { status: 403 },
  );
}
