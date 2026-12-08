# Shelter Housing Ltd. Website

A premium real estate development company website showcasing luxury residential and commercial projects.

## Overview

This is the official website for Shelter Housing Ltd., featuring:
- **Hero Section** with dynamic animations
- **Featured Projects** carousel showcasing ongoing, completed, and upcoming developments
- **About Section** highlighting company values and expertise
- **Why Choose Us** section with key differentiators
- **Testimonials** from satisfied clients
- **Contact Form** with EmailJS integration
- **Responsive Design** optimized for all devices

## Tech Stack

- **Next.js 16** (App Router) with **React 19** and TypeScript
- **Cloudflare Workers** hosting via the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare)
- **Tailwind CSS** + **shadcn/ui** components
- **GSAP** and **Motion** for animations
- **Lucide** / **Tabler** icons
- **Neon Postgres** with **Drizzle ORM** (migrations in `drizzle/`)
- **Cloudflare R2** for project images and brochures, served through `/media`
- **EmailJS** for the contact form (to be replaced by an API route, see `docs/adr/0005-contact-form-api-route.md`)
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
- `npm run db:generate` - Generate a migration from `src/server/db/schema.ts`
- `npm run db:migrate` - Apply migrations to `DATABASE_URL`
- `npm run db:seed` - Copy the original hardcoded projects into the database and their files into **local** R2 (add `-- --remote` for the real bucket)

## Environment Variables

See `.env.example`. All current variables are `NEXT_PUBLIC_*`, so they are **inlined at build time**: they must be present in `.env` (or the build environment) when running `build`, `preview` or `deploy`.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_EMAILJS_SERVICE_ID`, `NEXT_PUBLIC_EMAILJS_TEMPLATE_ID`, `NEXT_PUBLIC_EMAILJS_PUBLIC_KEY` | Contact form (EmailJS) |
| `NEXT_PUBLIC_CLOUDINARY_VIDEO_MOBILE`, `NEXT_PUBLIC_CLOUDINARY_VIDEO_DESKTOP` | Hero background video URLs |

| `DATABASE_URL` | Neon connection string. Read at runtime: `.env` for `next dev`, `.dev.vars` for `npm run preview`, a Worker secret in production |
| `NEXT_PUBLIC_MEDIA_BASE_URL` | Optional. Base URL for R2 media; defaults to the `/media` route |

### First-time database setup

```bash
npm run db:migrate   # create tables in Neon
npm run db:seed      # projects -> Neon, images -> local R2 (wrangler dev reads .wrangler/state)
```

The EmailJS template uses `{{name}}`, `{{email}}`, `{{phone}}`, `{{message}}` and `{{time}}`.

## Project Structure

```
src/
├── app/             # Next.js App Router (layout, page, providers)
├── assets/          # Bundled images
├── components/      # Page sections and shadcn/ui components
├── constants/       # Site content and configuration
├── hooks/           # Custom React hooks
├── lib/             # Utilities, site metadata, media URLs, EmailJS service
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

## License

© 2025 Shelter Housing Ltd. All rights reserved.
