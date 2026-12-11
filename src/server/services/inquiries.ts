import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/server/db";
import { inquiries } from "@/server/db/schema";
import { HONEYPOT_FIELD, validateInquiry, type InquiryFieldErrors, type InquiryInput } from "@/lib/inquiry";
import { SITE_URL } from "@/lib/site";

/** A notification to the company inbox. The adapter decides the from and to addresses. */
export interface NotificationEmail {
  subject: string;
  text: string;
  html: string;
  /** The visitor's address, so staff can reply straight from Gmail. */
  replyTo: { email: string; name: string };
}

export interface Mailer {
  send(email: NotificationEmail): Promise<void>;
}

export interface CaptchaVerifier {
  /** True only if the token is a valid, unused Turnstile token. */
  verify(token: string, remoteIp: string | null): Promise<boolean>;
}

export interface Logger {
  error(message: string, details?: unknown): void;
}

export interface InquiriesDeps {
  db: Database;
  mailer: Mailer;
  captcha: CaptchaVerifier;
  logger?: Logger;
}

export type SubmitResult =
  | { ok: true }
  | { ok: false; reason: "invalid"; fieldErrors: InquiryFieldErrors }
  | { ok: false; reason: "captcha" | "invalid-request-id" | "request-conflict" };

const requestIdSchema = z.uuidv4().optional();

/**
 * Handles a contact-form submission: honeypot, validation, captcha, store,
 * then notify. The inquiry is kept even if the notification fails.
 */
export async function submitInquiry(
  deps: InquiriesDeps,
  body: unknown,
  { remoteIp = null }: { remoteIp?: string | null } = {},
): Promise<SubmitResult> {
  const fields = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;

  // Bots that fill every field get a normal-looking success, and nothing is stored.
  const honeypot = fields[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim() !== "") return { ok: true };

  const validation = validateInquiry(fields);
  if (validation.success === false) return { ok: false, reason: "invalid", fieldErrors: validation.fieldErrors };

  const request = requestIdSchema.safeParse(fields.requestId);
  if (!request.success) return { ok: false, reason: "invalid-request-id" };

  const token = typeof fields.turnstileToken === "string" ? fields.turnstileToken : "";
  if (!token || !(await deps.captcha.verify(token, remoteIp))) return { ok: false, reason: "captcha" };

  const input = validation.data;
  const requestId = request.data;
  const [stored] = await deps.db
    .insert(inquiries)
    .values({ ...input, requestId })
    .onConflictDoNothing({ target: inquiries.requestId })
    .returning({ id: inquiries.id, receivedAt: inquiries.receivedAt });

  if (!stored) {
    if (!requestId) throw new Error("Inquiry insert returned no row");
    const [original] = await deps.db
      .select({ name: inquiries.name, email: inquiries.email, phone: inquiries.phone, message: inquiries.message })
      .from(inquiries)
      .where(eq(inquiries.requestId, requestId))
      .limit(1);

    if (
      original &&
      original.name === input.name &&
      original.email === input.email &&
      original.phone === input.phone &&
      original.message === input.message
    ) {
      return { ok: true };
    }
    return { ok: false, reason: "request-conflict" };
  }

  try {
    await deps.mailer.send(notificationEmail(input, stored.receivedAt, `${SITE_URL}/admin/inquiries/${stored.id}`));
    await deps.db.update(inquiries).set({ notificationSent: true }).where(eq(inquiries.id, stored.id));
  } catch (error) {
    deps.logger?.error(`Inquiry ${stored.id}: notification email failed`, error);
  }
  return { ok: true };
}

export function notificationEmail(input: InquiryInput, receivedAt: Date, inboxUrl?: string): NotificationEmail {
  const when = receivedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });
  const rows: [string, string][] = [
    ["Name", input.name],
    ["Email", input.email],
    ["Phone", input.phone ?? "Not provided"],
    ["Received", `${when} (Dhaka)`],
  ];

  const text = [
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    input.message,
    "",
    "Reply to this email to answer them.",
    ...(inboxUrl ? [`Open in the admin inbox: ${inboxUrl}`] : []),
  ].join("\n");
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#1a3d35">
<h2 style="margin:0 0 16px">New inquiry from the website</h2>
<table cellpadding="4" style="border-collapse:collapse">${rows
    .map(([label, value]) => `<tr><td style="color:#667"><strong>${label}</strong></td><td>${escapeHtml(value)}</td></tr>`)
    .join("")}</table>
<p style="white-space:pre-wrap;border-left:3px solid #c9b48a;padding-left:12px">${escapeHtml(input.message)}</p>
<p style="color:#667;font-size:13px">Reply to this email to answer them.${
    inboxUrl ? ` · <a href="${escapeHtml(inboxUrl)}" style="color:#1a3d35">Open in the admin inbox</a>` : ""
  }</p>
</body></html>`;

  return {
    subject: `New inquiry from ${singleLine(input.name)}`,
    text,
    html,
    replyTo: { email: input.email, name: singleLine(input.name) },
  };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** Header values must not contain line breaks. */
function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}
