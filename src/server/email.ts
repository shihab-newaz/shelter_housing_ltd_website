import type { Mailer } from "@/server/services/inquiries";

/** Must be on a domain onboarded to Cloudflare Email Sending. */
export const NOTIFICATION_FROM = { email: "noreply@shelterhousinglimited.com", name: "Shelter Housing Website" };
/** Must be a verified destination address while we're on the Workers Free plan. */
export const NOTIFICATION_TO = "shelterhousinglimited@gmail.com";

/** The slice of Cloudflare's `send_email` binding we use. */
export interface SendEmailBinding {
  send(message: {
    from: { email: string; name: string };
    to: string;
    subject: string;
    text: string;
    html: string;
    replyTo: { email: string; name: string };
  }): Promise<{ messageId: string }>;
}

/** Sends notifications through the Cloudflare Email Service binding (EMAIL in wrangler.jsonc). */
export function createMailer(binding: SendEmailBinding | undefined): Mailer {
  return {
    async send(email) {
      if (!binding) throw new Error("The EMAIL send_email binding is not configured.");
      await binding.send({ from: NOTIFICATION_FROM, to: NOTIFICATION_TO, ...email });
    },
  };
}
