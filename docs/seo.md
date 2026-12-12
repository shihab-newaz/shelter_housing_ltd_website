# SEO

What was checked and changed for search engines, why, and what is still open. The audit ran against the live site on 2026-12-13 (read-only checks, plus Lighthouse in mobile mode).

## How the site is set up for search

| Area | Where it lives |
|---|---|
| Site name, URL, default title, description and preview image | `src/lib/site.ts` |
| Default metadata (title, Open Graph, Twitter, icons, manifest, Google verification tag) | `src/app/layout.tsx` |
| Home page canonical | `src/app/page.tsx` |
| Project page metadata and JSON-LD | `src/app/projects/[slug]/page.tsx`, `src/lib/project-seo.ts` |
| 404 page (noindex) | `src/app/not-found.tsx` |
| Sitemap (home page plus every published project, with `lastmod`) | `src/app/sitemap.ts` |
| robots.txt (blocks `/admin` and `/api/`, points at the sitemap) | `public/robots.txt` |
| Static asset caching | `public/_headers` |

Drafts are never in the sitemap and return 404 to signed-out visitors. Admin pages send `noindex, nofollow`.

## The audit (2026-12-13)

17 checks against `https://www.shelterhousinglimited.com`:

- **Crawling:** robots.txt, sitemap validity and that every sitemap URL returns 200, no stray `noindex`, real 404 status for unknown projects.
- **Duplicates:** HTTPS and www redirects, canonical address on every page.
- **Previews:** unique titles and descriptions, Open Graph and Twitter tags, preview image URLs, favicon and manifest files.
- **Content:** one `<h1>` per page, heading order, image alt text, server-rendered text, `<html lang>`.
- **Structured data:** the company JSON-LD.
- **Speed:** Lighthouse on mobile for the home page and one project page, image formats and cache headers.

Passed from the start: robots.txt, sitemap (23 URLs, all 200), canonicals on all 23 pages, unique titles and descriptions, one h1 per page, alt text on every image, server-rendered HTML, `lang="en"`, the company JSON-LD, the favicon and manifest files, and WebP resizing with `immutable` caching for project photos.

## Problems found and how each was fixed

| Problem | Fix | Issue / PR |
|---|---|---|
| `/og-image.jpg` returned 404, so the home page had no share preview | Added a 1200×630 `public/og-image.jpg` (the logo on the brand green) | #28, #34 |
| Projects without a cover photo (Kazi Mansion, Safara) had an empty `og:image` | Project metadata falls back to `DEFAULT_OG_IMAGE` | #28, #34 |
| The 404 page inherited the home page's canonical `/`, title and `index, follow` | Added `not-found.tsx` with its own title and `noindex`; moved the canonical out of the root layout into the home page | #29, #34 |
| Heading order skipped levels (project pages h1 → h3; home Contact and Footer h3 → h4) | Project sections are h2; Contact cards and Footer columns are h3 | #30, #34 |
| Colour contrast failed on both pages; office photos were 1.1–1.9 MB with `max-age=0` | Darker muted text and project status label; office photos resized to 1600px (100–250 KB); `public/_headers` marks `/_next/static/*` as `immutable` | #31, #34 |
| The keywords tag said "luxury real estate…" (Google ignores it); the LinkedIn URL was a personal-profile pattern with spaces | Removed the keywords tag and the LinkedIn link | #32, #34 |
| `http://` served 200 and `http://shelterhousinglimited.com` returned 522 | Cloudflare "Always Use HTTPS" turned on in the dashboard | #33 |
| Project pages repeated the company JSON-LD; the sitemap had no dates | Company data became a `RealEstateAgent` with address, opening hours and area served. Each project gets `ApartmentComplex` and `BreadcrumbList` data. Sitemap entries carry `lastmod`. | #36, #37 |

Release PR for the first batch: #35 (`main` → `production`).

## Results after the fixes (live, 2026-12-13)

| Check | Before | After |
|---|---|---|
| Lighthouse home (mobile), performance / accessibility / SEO | 88 / 90 / 100 | 98 / 95 / 100 |
| Lighthouse project (mobile), performance / accessibility / SEO | 95 / 94 / 100 | 95 / 100 / 100 |
| LCP home / project | 1.9s / 2.5s | 1.1s / 2.9s |
| CLS | 0 | 0 |
| Sitemap pages with a correct canonical, preview image and heading order | 20 of 23 | 23 of 23 |

## Google Search Console

- The property is `https://www.shelterhousinglimited.com/`, verified through the tag in `src/app/layout.tsx`.
- Before 2026-12-13 no sitemap was submitted. `/sitemap.xml` was submitted that day and read successfully (23 pages discovered).
- The home page is indexed. It was last crawled on 2026-12-12, before the fixes were deployed, so Google still holds the old version until it re-crawls.
- The Page indexing report showed 1 indexed and 21 not indexed. The URLs it lists are old `/?s=…` search URLs from the previous site (last crawled early 2025). They need no action and will drop off.
- Core Web Vitals show no data yet because the site doesn't get enough traffic.

## Still open

- **Project page LCP is 2.9s** against a target of under 2.5s. The cover is requested at 3840px wide; the likely fix is the image `sizes` attribute.
- **LinkedIn** link removed until the company page URL is known; add it back to `src/constants/footer.ts`.
- **Content:** Shelter Safara's location is "TBD", and Kazi Mansion and Safara have no cover photo. Fix both in the admin.
- **Descriptions** over 160 characters on some projects (Hafez Sharif Tayeba Tower is 238).
- **Geo coordinates** are missing from the company structured data.
- **In Search Console:** use "Request indexing" on the home page and key projects, then check the Page indexing report after about a week.
- **Outside the site:** claim a Google Business Profile, link to the site from the Facebook, Instagram and LinkedIn profiles, and list the company in Bangladeshi property directories.

## Ideas not yet done

- A `/projects` index page that links to every project.
- Richer project pages (a description, nearby places, amenities, descriptive alt text per photo).
- Area pages for the neighbourhoods you build in.
- Bangla pages with `hreflang`.

## Re-running the audit

Everything above uses read-only requests, so it is safe to repeat. The simplest checks:

1. `curl` the sitemap and confirm each URL returns 200 with a canonical equal to its own address.
2. Check `/og-image.jpg`, `/site.webmanifest` and the favicon files return 200.
3. `curl -I http://www.shelterhousinglimited.com/` should return a 301 to HTTPS.
4. Run Lighthouse in mobile mode on the home page and one project page.
5. Paste a project URL into Google's Rich Results Test to confirm the structured data parses.
