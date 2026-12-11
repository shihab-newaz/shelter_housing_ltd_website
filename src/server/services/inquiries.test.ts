import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/server/db";
import { inquiries } from "@/server/db/schema";
import { handleInquiryPost } from "@/server/http/inquiries";
import { createTestDb } from "@/server/testing/db";
import { notificationEmail, submitInquiry, type InquiriesDeps, type NotificationEmail } from "./inquiries";

const valid = {
  name: "  Ayesha Rahman ",
  email: "ayesha@example.com",
  phone: "+880 1711-000000",
  message: "I'm interested in a 1,450 sq ft flat at Shelter Valencia.",
  turnstileToken: "token-ok",
  website: "",
};

let db: Database;
let sent: NotificationEmail[];
let deps: InquiriesDeps;

beforeEach(async () => {
  db = await createTestDb();
  sent = [];
  deps = {
    db,
    mailer: { send: async (email) => void sent.push(email) },
    captcha: { verify: async (token) => token === "token-ok" },
    logger: { error: vi.fn() },
  };
});

describe("submitInquiry", () => {
  it("stores a valid inquiry as new and emails the company", async () => {
    expect(await submitInquiry(deps, valid)).toEqual({ ok: true });

    const rows = await db.select().from(inquiries);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: "Ayesha Rahman",
      email: "ayesha@example.com",
      phone: "+880 1711-000000",
      status: "new",
      notificationSent: true,
    });
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe("New inquiry from Ayesha Rahman");
    expect(sent[0].replyTo).toEqual({ email: "ayesha@example.com", name: "Ayesha Rahman" });
    expect(sent[0].text).toContain("Shelter Valencia");
    expect(sent[0].text).toContain(`https://www.shelterhousinglimited.com/admin/inquiries/${rows[0].id}`);
    expect(sent[0].html).toContain(`/admin/inquiries/${rows[0].id}`);
  });

  it("keeps the inquiry when the email fails, with the flag left false", async () => {
    deps.mailer = { send: async () => Promise.reject(Object.assign(new Error("nope"), { code: "E_DELIVERY_FAILED" })) };

    expect(await submitInquiry(deps, valid)).toEqual({ ok: true });

    const [row] = await db.select().from(inquiries);
    expect(row.notificationSent).toBe(false);
    expect(deps.logger.error).toHaveBeenCalledOnce();
  });

  it("rejects a failed captcha and stores nothing", async () => {
    expect(await submitInquiry(deps, { ...valid, turnstileToken: "forged" })).toEqual({ ok: false, reason: "captcha" });
    expect(await submitInquiry(deps, { ...valid, turnstileToken: undefined })).toEqual({ ok: false, reason: "captcha" });

    expect(await db.select().from(inquiries)).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("answers success to a filled honeypot without storing, verifying or emailing", async () => {
    const verify = vi.fn(async () => true);
    deps.captcha = { verify };

    expect(await submitInquiry(deps, { ...valid, website: "https://spam.example" })).toEqual({ ok: true });

    expect(await db.select().from(inquiries)).toEqual([]);
    expect(verify).not.toHaveBeenCalled();
    expect(sent).toEqual([]);
  });

  it("returns an error for each invalid field and stores nothing", async () => {
    const result = await submitInquiry(deps, {
      name: "  ",
      email: "not-an-email",
      phone: "call me",
      message: "Hi",
      turnstileToken: "token-ok",
    });

    expect(result).toEqual({
      ok: false,
      reason: "invalid",
      fieldErrors: {
        name: "Name is required",
        email: "Please enter a valid email address",
        phone: "Please enter a valid phone number",
        message: "Message must be at least 10 characters",
      },
    });
    expect(await db.select().from(inquiries)).toEqual([]);
  });

  it("treats missing fields as required, and phone as optional", async () => {
    const result = await submitInquiry(deps, { turnstileToken: "token-ok" });

    expect(result).toMatchObject({
      reason: "invalid",
      fieldErrors: { name: "Name is required", email: "Email is required", message: "Message is required" },
    });
    expect("fieldErrors" in result && "phone" in result.fieldErrors).toBe(false);
  });

  it("stores an empty phone as null", async () => {
    await submitInquiry(deps, { ...valid, phone: "   " });

    const [row] = await db.select().from(inquiries);
    expect(row.phone).toBeNull();
  });
});

describe("notificationEmail", () => {
  it("escapes HTML and keeps the subject on one line", () => {
    const email = notificationEmail(
      { name: "Eve\r\nBcc: x@example.com", email: "eve@example.com", phone: null, message: "<script>alert(1)</script>" },
      new Date("2026-12-10T06:00:00Z"),
    );

    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&#60;script&#62;");
    expect(email.subject).toBe("New inquiry from Eve Bcc: x@example.com");
    expect(email.text).toContain("Phone: Not provided");
    expect(email.text).toContain("10 Dec 2026, 12:00 (Dhaka)");
  });
});

describe("POST /api/inquiries", () => {
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    handleInquiryPost(
      new Request("http://localhost/api/inquiries", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      deps,
    );

  it("returns 201 when stored", async () => {
    expect((await post(valid)).status).toBe(201);
  });

  it("returns the same receipt when a saved inquiry is retried with a fresh captcha token", async () => {
    const requestId = crypto.randomUUID();
    const tokens = new Set(["token-ok", "token-new"]);
    const verify = vi.fn(async (token: string) => tokens.delete(token));
    deps.captcha = { verify };

    const original = await post({ ...valid, requestId });
    const retry = await post({ ...valid, requestId, turnstileToken: "token-new" });

    expect(original.status).toBe(201);
    expect(retry.status).toBe(201);
    expect(await retry.json()).toEqual(await original.json());
    expect(verify.mock.calls).toEqual([["token-ok", null], ["token-new", null]]);
    expect({ rows: (await db.select().from(inquiries)).length, notifications: sent.length }).toEqual({
      rows: 1,
      notifications: 1,
    });
  });

  it("keeps one inquiry when concurrent retries overlap with a failed notification", async () => {
    const requestId = crypto.randomUUID();
    deps.captcha = { verify: async (token) => token === "token-ok" || token === "token-new" };
    const send = vi.fn(async () => {
      throw new Error("Delivery failed");
    });
    deps.mailer = { send };

    const [original, retry] = await Promise.all([
      post({ ...valid, requestId, phone: "" }),
      post({ ...valid, requestId, phone: "   ", turnstileToken: "token-new" }),
    ]);

    expect([original.status, retry.status]).toEqual([201, 201]);
    const rows = await db.select().from(inquiries);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ phone: null, status: "new", notificationSent: false });
    expect(send).toHaveBeenCalledOnce();
    expect(deps.logger.error).toHaveBeenCalledOnce();
  });

  it("checks captcha on replay and refuses to reuse an ID for a different inquiry", async () => {
    const requestId = crypto.randomUUID();
    const original = await post({ ...valid, requestId });
    const rejectedCaptcha = await post({ ...valid, requestId, turnstileToken: "rejected" });
    const conflict = await post({ ...valid, requestId, message: "This is a different inquiry." });

    expect([original.status, rejectedCaptcha.status, conflict.status]).toEqual([201, 403, 400]);
    expect(await db.select().from(inquiries)).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it("accepts new request IDs and remains compatible with callers without an ID", async () => {
    const invalid = await post({ ...valid, requestId: "invalid" });
    const first = await post({ ...valid, requestId: crypto.randomUUID() });
    const second = await post({ ...valid, requestId: crypto.randomUUID() });
    const legacy = await post(valid);
    const repeatedLegacy = await post(valid);

    expect([invalid.status, first.status, second.status, legacy.status, repeatedLegacy.status]).toEqual([400, 201, 201, 201, 201]);
    expect(await db.select().from(inquiries)).toHaveLength(4);
    expect(sent).toHaveLength(4);
  });

  it("returns 201 for a filled honeypot", async () => {
    expect((await post({ ...valid, website: "spam" })).status).toBe(201);
  });

  it("returns 400 with field errors", async () => {
    const response = await post({ ...valid, email: "nope" });

    expect(response.status).toBe(400);
    expect(((await response.json()) as { fieldErrors: unknown }).fieldErrors).toEqual({ email: "Please enter a valid email address" });
  });

  it("returns 400 for a body that isn't JSON", async () => {
    expect((await post("name=x")).status).toBe(400);
  });

  it("returns 403 when the captcha fails", async () => {
    expect((await post({ ...valid, turnstileToken: "forged" })).status).toBe(403);
  });

  it("passes the visitor's IP to the captcha check", async () => {
    const verify = vi.fn(async () => true);
    deps.captcha = { verify };

    await post(valid, { "cf-connecting-ip": "203.0.113.7" });

    expect(verify).toHaveBeenCalledWith("token-ok", "203.0.113.7");
  });
});
