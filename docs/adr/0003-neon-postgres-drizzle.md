# 3. Use Neon Postgres with Drizzle ORM

- Status: Accepted
- Date: 2026-12-09

## Context

We need a free cloud database that works from Next.js API routes running on Cloudflare Workers. The data is small and relational: projects with images and flat sizes, testimonials, inquiries, users and sessions, and an audit log.

Options we considered:

- **Neon** (serverless Postgres)
- **Supabase**: Postgres plus auth plus storage, but free projects pause after 7 days without activity.
- **MongoDB Atlas M0**: a document store, while our data is relational.
- **Turso** (SQLite)

## Decision

Use **Neon Postgres** through its HTTP/serverless driver (`@neondatabase/serverless`), with **Drizzle ORM** and `drizzle-kit` migrations.

## Consequences

- It is real Postgres with a typed schema, and the same schema serves the public site, the admin panel and the admin sign-in (Better Auth's Drizzle adapter, see ADR 4).
- The HTTP driver avoids running out of connections on serverless functions and works inside Workers.
- Neon scales to zero when idle, which adds a cold-start delay on the first query, but it never pauses the project. Cached public pages hide the delay.
- Database branching gives each preview deployment or developer its own isolated copy.
- The free tier (around 0.5 GB) is far more than tens of projects and thousands of inquiries need.
- Files are never stored in the database; they go to R2 (see [ADR 2](0002-cloudflare-hosting-storage-email.md)).
