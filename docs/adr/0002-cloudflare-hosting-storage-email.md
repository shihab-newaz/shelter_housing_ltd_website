# 2. Host on Cloudflare: Workers, R2 and Email Service

- Status: Accepted
- Date: 2026-12-09

## Context

The budget is $0 to start. This is a company (commercial) site.

- **Vercel Hobby** forbids commercial use, and Pro costs $20/month.
- **Netlify Free** has a hard cap of 300 credits/month and pauses the site when the credits run out. That is a bad failure mode for a company website with about 25 MB of project photos.
- **Cloudflare Workers Free** allows commercial use and gives 100k requests/day and unlimited static assets. Its limit is 10 ms of CPU per request.

The site also needs file storage for project images and brochure PDFs, and a way to send inquiry notification emails.

## Decision

- **Hosting:** Cloudflare Workers, running Next.js through the `@opennextjs/cloudflare` adapter, on the free plan.
- **Files:** Cloudflare R2 (10 GB free, no download fees). The admin uploads straight to R2 through presigned URLs, and the database stores only object keys. Images are served with `next/image` through Cloudflare Images (5,000 transforms/month free).
- **Email:** Cloudflare Email Service via a Workers binding, sending from `noreply@shelterhousinglimited.com`. This replaces EmailJS.
- **DNS:** the nameservers for `shelterhousinglimited.com` move to Cloudflare; the domain stays registered where it is. Both the Workers custom domain and sending email from the domain need this.

## Consequences

- Hosting, storage, email and DNS are all on one vendor and one dashboard.
- **The 10 ms CPU limit is the main risk.** It is reduced by caching public pages and by avoiding CPU-heavy work in requests (no password hashing, see [ADR 4](0004-authjs-google-allowlist-roles.md)). If it is still hit, the fallback is Workers Paid at **$5/month**, which also lifts the email limit below.
- On the free plan, Email Service can **only send to verified destination addresses**. That is fine for inquiry notifications to the company Gmail. Auto-replies to people who submit the form are out of scope until we move to Workers Paid (see [ADR 5](0005-contact-form-api-route.md)).
- On-demand revalidation in OpenNext needs Cloudflare's incremental and tag cache bindings, which adds some configuration.
- The OpenNext docs and Cloudflare's limits page disagree on the free-plan Worker size limit (3 MiB vs 64 MiB). Check the bundle size at the first deploy.
