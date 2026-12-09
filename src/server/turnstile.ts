import type { CaptchaVerifier } from "@/server/services/inquiries";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/**
 * Cloudflare Turnstile server-side check. Fails closed: if Cloudflare can't
 * be reached, the submission is refused and the visitor can retry.
 */
export function createTurnstileVerifier(secret: string | undefined, fetchImpl: typeof fetch = fetch): CaptchaVerifier {
  if (!secret) {
    throw new Error("TURNSTILE_SECRET_KEY is not set. Use Cloudflare's test secret locally (see .env.example).");
  }
  return {
    async verify(token, remoteIp) {
      const form = new FormData();
      form.append("secret", secret);
      form.append("response", token);
      if (remoteIp) form.append("remoteip", remoteIp);
      try {
        const response = await fetchImpl(SITEVERIFY_URL, { method: "POST", body: form });
        if (!response.ok) return false;
        const result = (await response.json()) as { success?: boolean };
        return result.success === true;
      } catch (error) {
        console.error("Turnstile siteverify failed", error);
        return false;
      }
    },
  };
}
