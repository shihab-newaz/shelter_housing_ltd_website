import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/server/db";
import { createMailer, type SendEmailBinding } from "@/server/email";
import { handleInquiryPost } from "@/server/http/inquiries";
import { createTurnstileVerifier } from "@/server/turnstile";

export async function POST(request: Request) {
  const { env } = getCloudflareContext();
  return handleInquiryPost(request, {
    db: getDb(),
    mailer: createMailer((env as { EMAIL?: SendEmailBinding }).EMAIL),
    captcha: createTurnstileVerifier(process.env.TURNSTILE_SECRET_KEY),
    logger: console,
  });
}
