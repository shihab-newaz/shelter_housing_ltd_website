# Shelter Housing Ltd. Website

A premium real estate development company website showcasing luxury residential and commercial projects.

## Overview

This is the official website for Shelter Housing Ltd., featuring:
- **Hero Section** with dynamic animations
- **Featured Projects** carousel showcasing ongoing, completed, and upcoming developments
- **About Section** highlighting company values and expertise
- **Why Choose Us** section with key differentiators
- **Testimonials** from satisfied clients
- **Contact Form** that stores inquiries in the database and emails the company inbox
- **Responsive Design** optimized for all devices

## Tech Stack

- **Next.js 16** (App Router) with **React 19** and TypeScript
- **Cloudflare Workers** hosting via the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare)
- **Tailwind CSS** + **shadcn/ui** components
- **GSAP** and **Motion** for animations
- **Lucide** / **Tabler** icons
- **Neon Postgres** with **Drizzle ORM** (migrations in `drizzle/`)
- **Cloudflare R2** for project images and brochures, served through `/media`
- **Cloudflare Email Service** for inquiry notifications and **Turnstile** against spam (`POST /api/inquiries`)
- **Better Auth** (Google, allowlist, database sessions) for the admin panel at `/admin`
- **Vitest** for tests

Architecture decisions are recorded in [`docs/adr/`](docs/adr/).

## Getting Started

### Prerequisites

- Node.js 22 or higher
- npm

### Installation

```bash
npm install
cp .env.example .env   # then fill in the values
npm run dev
```

The app runs at `http://localhost:3000`.

## Available Scripts

- `npm run dev` - Next.js development server
- `npm run build` - Next.js production build
- `npm run preview` - Build for Cloudflare and run it locally in the Workers runtime (`http://localhost:8787`)
- `npm run deploy` - Build for Cloudflare and deploy the Worker (needs `npx wrangler login`)
- `npm run lint` - ESLint
- `npm run typecheck` - TypeScript
- `npm test` - Vitest (service tests run against in-memory Postgres via PGlite)
- `npm run test:smoke` - Playwright smoke tests against a running site (default `http://localhost:8787`; set `SMOKE_BASE_URL` for a deployment). Run `npx playwright install chromium` once first. The contact test submits a real inquiry, so use Turnstile test keys and never point it at production.
- `npm run db:generate` - Generate a migration from `src/server/db/schema.ts`
- `npm run db:migrate` - Apply migrations to `DATABASE_URL`
- `npm run db:seed` - Copy the original hardcoded projects into the database and their files into **local** R2 (add `-- --remote` for the real bucket)

## Environment Variables

See `.env.example`. `NEXT_PUBLIC_*` variables are **inlined at build time**: they must be present in `.env` (or the build environment) when running `build`, `preview` or `deploy`. The others are read at runtime: `.env` for `next dev` and `npm run preview`, Worker secrets in production.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CLOUDINARY_VIDEO_MOBILE`, `NEXT_PUBLIC_CLOUDINARY_VIDEO_DESKTOP` | Hero background video URLs |
| `DATABASE_URL` | Neon connection string (pooled) |
| `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Admin sign-in (Better Auth + Google OAuth). See [Admin sign-in](#admin-sign-in) |
| `OWNER_EMAIL` | The first Owner, used only while the allowlist has no Owner |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Contact-form spam check. Use Cloudflare's test keys locally (see `.env.example`) |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Optional. Base URL for R2 media; defaults to the `/media` route |

### First-time database setup

```bash
npm run db:migrate   # create tables in Neon
npm run db:seed      # projects -> Neon, images -> local R2 (wrangler dev reads .wrangler/state)
```

### Admin sign-in

Admins sign in at `/admin` with Google, through [Better Auth](https://www.better-auth.com) (ADR 0004). Only emails on the allowlist (managed by Owners at `/admin/team`) get in. `OWNER_EMAIL` becomes the first Owner the first time they sign in, as long as the allowlist has no Owner.

1. Generate `AUTH_SECRET` with `openssl rand -base64 32`.
2. In the Google Cloud console (APIs & Services > Credentials), create an **OAuth client ID** of type *Web application* and copy its ID and secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
3. Add these **Authorized redirect URIs** to the client:
   - `https://www.shelterhousinglimited.com/api/auth/callback/google` (production)
   - `http://localhost:3000/api/auth/callback/google` (`npm run dev`)
   - `http://localhost:8787/api/auth/callback/google` (`npm run preview`)

There is no base-URL variable to set: the redirect URI is built from the request's host when it is `www.shelterhousinglimited.com` or `localhost`/`127.0.0.1` on any port (`https` for the site, `http` for local hosts). Any other host uses the production URL. To serve the admin from another domain, add it to `SITE_BASE_URL` in `src/server/auth/better-auth.ts` and register its redirect URI.

Sessions are stored in the `sessions` table and checked on every request, so removing someone from the allowlist signs them out immediately. Google's access and refresh tokens are never stored.

### Contact-form email

Notifications go from `noreply@shelterhousinglimited.com` to `shelterhousinglimited@gmail.com` through the `EMAIL` binding in `wrangler.jsonc`. Locally, sends are simulated and logged. In production, the domain must be onboarded to Cloudflare Email Sending, and on the Workers Free plan the Gmail address must be a verified destination.

## Project Structure

```
src/
├── app/             # Next.js App Router (layout, page, providers)
├── assets/          # Bundled images
├── components/      # Page sections and shadcn/ui components
├── constants/       # Site content and configuration
├── hooks/           # Custom React hooks
├── lib/             # Utilities, site metadata, media URLs, inquiry validation
├── server/          # db (Drizzle schema + client), services (business rules), seed
└── types/           # TypeScript types
public/              # Static files (favicons, manifest, robots, sitemap, brochures)
drizzle/             # SQL migrations
scripts/             # One-off scripts (seed)
docs/adr/            # Architecture decision records
```

## Deployment

The site deploys to Cloudflare Workers:

```bash
npx wrangler login   # once
npm run deploy
```

Worker settings live in `wrangler.jsonc`; OpenNext settings in `open-next.config.ts`.

For the first production deploy (DNS, email, Google sign-in, Turnstile, secrets, seed, domain), follow [docs/go-live.md](docs/go-live.md).

## License

© 2025 Shelter Housing Ltd. All rights reserved.
