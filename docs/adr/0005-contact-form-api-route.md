# 5. Store contact-form inquiries through an API route, replacing EmailJS

- Status: Accepted
- Date: 2026-12-09

## Context

Today the contact form sends email from the browser through EmailJS, using `VITE_EMAILJS_*` keys. Nothing is stored, there is no spam protection, and staff cannot track follow-up.

## Decision

- The form posts to **`POST /api/inquiries`**. The route validates the input, saves the inquiry to Neon, and then sends a notification email to `shelterhousinglimited@gmail.com` from `noreply@shelterhousinglimited.com` through Cloudflare Email Service.
- **Spam protection:** Cloudflare Turnstile, verified on the server, plus a honeypot field.
- **Admin inquiry inbox** with statuses `new`, `contacted` and `closed`.
- **Retention:** inquiries are kept until deleted, and only Owners can delete them.
- **No auto-reply** to the person who submitted the form. The free plan can only send to verified addresses.
- `@emailjs/browser` and `src/lib/emailService.ts` are removed.

## Consequences

- Inquiries are kept even if the email fails. A failed email is logged and does not fail the submission.
- The company Gmail must be verified once as a destination in Cloudflare Email.
- An auto-reply can be added later if we move to Workers Paid ($5/month, 3,000 emails included).
- Inquiries contain personal data (name, email, phone), so access is restricted to logged-in admins.
