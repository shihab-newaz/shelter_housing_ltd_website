import { submitInquiry, type InquiriesDeps } from "@/server/services/inquiries";

const MAX_BODY_BYTES = 32 * 1024;

/** POST /api/inquiries: 201 accepted, 400 invalid, 403 captcha failed. */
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
  if (result.reason === "invalid-request-id") {
    return Response.json({ error: "Invalid inquiry request ID." }, { status: 400 });
  }
  if (result.reason === "request-conflict") {
    return Response.json(
      { error: "This submission no longer matches the original message. Please edit the form and try again." },
      { status: 400 },
    );
  }
  return Response.json(
    { error: "We couldn't verify that you're human. Please complete the check and try again." },
    { status: 403 },
  );
}
