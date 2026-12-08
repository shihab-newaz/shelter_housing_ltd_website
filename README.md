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
- `npm test` - Vitest

## Environment Variables

See `.env.example`. All current variables are `NEXT_PUBLIC_*`, so they are **inlined at build time**: they must be present in `.env` (or the build environment) when running `build`, `preview` or `deploy`.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_EMAILJS_SERVICE_ID`, `NEXT_PUBLIC_EMAILJS_TEMPLATE_ID`, `NEXT_PUBLIC_EMAILJS_PUBLIC_KEY` | Contact form (EmailJS) |
| `NEXT_PUBLIC_CLOUDINARY_VIDEO_MOBILE`, `NEXT_PUBLIC_CLOUDINARY_VIDEO_DESKTOP` | Hero background video URLs |

The EmailJS template uses `{{name}}`, `{{email}}`, `{{phone}}`, `{{message}}` and `{{time}}`.

## Project Structure

```
src/
├── app/             # Next.js App Router (layout, page, providers)
├── assets/          # Bundled images
├── components/      # Page sections and shadcn/ui components
├── constants/       # Site content and configuration
├── hooks/           # Custom React hooks
├── lib/             # Utilities, site metadata, EmailJS service
└── types/           # TypeScript types
public/              # Static files (favicons, manifest, robots, sitemap, brochures)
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
