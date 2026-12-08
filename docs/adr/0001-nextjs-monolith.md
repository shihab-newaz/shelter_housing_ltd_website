# 1. Migrate to a single Next.js app for the public site and the admin panel

- Status: Accepted
- Date: 2026-12-09

## Context

The site is a Vite + React 18 single-page app with one route (`src/pages/Index.tsx`). All content is hardcoded in `src/constants/*.ts`, and roughly 25 MB of images and brochures are bundled from `src/assets/`. SEO metadata is set on the client with `react-helmet-async`. We need an admin panel backed by Next.js API routes.

We considered two options:

- a separate Next.js admin/API app next to the existing Vite site, or
- migrating everything into one Next.js app.

## Decision

Migrate the whole site to one **Next.js (App Router)** application. The public pages and `/admin` live in the same app and read the same database. Public pages are rendered on the server and cached, and they are revalidated on demand when an admin saves.

The migration happens in place in this repository, on a `feat/nextjs-admin` branch. The existing shadcn/ui components and Tailwind setup are kept and reused for the admin UI.

## Consequences

- There is one deployment and no CORS, and public and admin code share one typed schema.
- SEO improves: metadata and content are rendered on the server, so `react-helmet-async` goes away.
- The site is small (about 12 components), so the migration is cheap. It is still a rewrite of the entry points and of the GSAP/motion client components, which need `"use client"`.
- `src/constants/projects.ts`, `testimonials.ts` and the bundled `src/assets/*` are deleted after the data is seeded into the database (see [ADR 6](0006-project-content-model.md)). Static copy (About, Why Choose Us, contacts, footer, office hours) stays in code.
