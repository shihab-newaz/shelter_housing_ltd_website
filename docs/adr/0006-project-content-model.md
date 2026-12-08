# 6. Project content model and moving content into the database

- Status: Accepted
- Date: 2026-12-09

## Context

Projects are currently typed in `src/types/project.ts`:

- one `image` per project
- elevator and parking values limited to fixed enums
- no per-project page: details open inside the single page
- no draft state and no control over display order

Testimonials are also hardcoded. When content moves into the database, admins need to edit all of this without a developer.

## Decision

Projects gain these fields:

- **`slug`**, plus a public page per project at `/projects/[slug]` with its own server-rendered metadata (and an entry in the sitemap).
- **Image gallery:** an ordered list of R2 images per project, with one marked as the cover.
- **`published`** flag (draft or published). Drafts are never shown on the public site.
- **`sortOrder`** and a **`featured`** flag to control the carousel.
- **Elevator and parking** become free text, and the admin form offers the old enum values as suggestions.

Fields kept as they are:

- `status` (ongoing, completed, upcoming)
- `title`
- `location`
- `landArea`
- `buildingHeight`
- `flatSizes` (a list of text values)
- `units`
- `completionDate`
- `floors`
- `fullAddress`
- brochure PDF (an R2 key)

Testimonials become a database table with the same `published` and `sortOrder` controls.

**Migration:** a one-off seed script loads `src/constants/projects.ts` and `testimonials.ts` into Neon and uploads `src/assets/*` to R2. After that, those constants and assets are deleted from the repo.

Saving in the admin triggers on-demand revalidation of the affected public pages.

## Consequences

- Project pages can be indexed individually, which matters for a real-estate site.
- Free-text elevator and parking values give up type safety for flexibility, and the display logic must handle arbitrary strings.
- The repo and bundle shrink by about 25 MB once the assets move to R2.
- The seed script runs once and is then kept only for reference.
