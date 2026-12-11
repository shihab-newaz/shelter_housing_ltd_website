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
- **Files:** Cloudflare R2 (10 GB free, no download fees). The admin uploads through the Worker into R2 (see the amendment below), and the database stores only object keys. Images are served with `next/image` through Cloudflare Images (5,000 transforms/month free).
- **Email:** Cloudflare Email Service via a Workers binding, sending from `noreply@shelterhousinglimited.com`. This replaces EmailJS.
- **DNS:** the nameservers for `shelterhousinglimited.com` move to Cloudflare; the domain stays registered where it is. Both the Workers custom domain and sending email from the domain need this.

## Consequences

- Hosting, storage, email and DNS are all on one vendor and one dashboard.
- **The 10 ms CPU limit is the main risk.** It is reduced by caching public pages and by avoiding CPU-heavy work in requests (passwords are hashed by Postgres, not the Worker, see [ADR 4](0004-authjs-google-allowlist-roles.md)). If it is still hit, the fallback is Workers Paid at **$5/month**, which also lifts the email limit below.
- On the free plan, Email Service can **only send to verified destination addresses**. That is fine for inquiry notifications to the company Gmail. Auto-replies to people who submit the form are out of scope until we move to Workers Paid (see [ADR 5](0005-contact-form-api-route.md)).
- On-demand revalidation in OpenNext needs Cloudflare's incremental and tag cache bindings, which adds some configuration.
- The OpenNext docs and Cloudflare's limits page disagree on the free-plan Worker size limit (3 MiB vs 64 MiB). Check the bundle size at the first deploy.

## Amendment (December 2026): uploads go through the Worker

Presigned URLs were replaced before they were built (ticket #10):

- **Uploads:** the browser sends each file to an admin API route (`/api/admin/projects/<id>/images` or `/brochure`), and the Worker writes it to R2 through the `MEDIA` binding.
  - No R2 API token is needed.
  - The file type is checked from the file's contents before anything is stored.
  - A file is only stored as part of attaching it to a project, so there are no orphaned uploads.
  - The size limits (10 MB for photos, 20 MB for PDFs) are well inside the Worker's request body limit.
- **Resizing:** OpenNext's built-in image optimizer can only read static assets, not `/media`.
  - So `next/image` uses a custom loader that points at the `/media` route, which resizes with the Cloudflare Images binding (`IMAGES`).
  - The route accepts only the widths and quality `next/image` uses, which keeps the number of unique transformations within the free allowance.
