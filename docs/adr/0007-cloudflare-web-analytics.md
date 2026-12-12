# 7. Use Cloudflare Web Analytics for admin visitor stats

- Status: Accepted
- Date: 2026-12-13

## Context

The admin wanted to see visits and clicks on the public site. The budget is still $0 (ADR 0002), and the site already runs on Cloudflare.

Options:

- **Cloudflare Web Analytics.** Free, no cookies, no consent banner. Numbers are read from the GraphQL Analytics API.
- **Our own tracking.** An events table in Neon, written on each click or page view. It can track business actions such as phone and WhatsApp clicks, but it adds writes on every visit and more code to keep.
- **A third-party tool** (Google Analytics, Plausible). Adds a vendor, a script and, for some, a cost or a consent banner.

## Decision

Use Cloudflare Web Analytics, and show it on an admin **Analytics** page by calling the GraphQL API on each page load. Do not store analytics in our database.

- Cloudflare injects the beacon itself ("Enable, excluding visitor data in the EU"), so the site code has no tracking script.
- The page needs `CF_ACCOUNT_ID`, `CF_WEB_ANALYTICS_SITE_TAG` and `CF_ANALYTICS_API_TOKEN` (read-only, Account Analytics). They are Worker secrets.

## Consequences

- No cost, no cookies, and no new tables or writes.
- Counts are sampled estimates. They do not match Cloudflare's dashboard exactly.
- Bots that run JavaScript are counted as visitors. Filtering them out is not built yet.
- EU, UK and Swiss visitors are not counted, because of the injection setting.
- No IP addresses and no click events. If the owner later wants click tracking (for example the contact buttons), that needs our own events table and a new decision.
- The page depends on Cloudflare's GraphQL schema. If Cloudflare renames the fields, the page shows an error until the query is updated.

Details and setup: [docs/analytics.md](../analytics.md).
