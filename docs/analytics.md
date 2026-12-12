# Admin Analytics

The **Analytics** page in the admin panel (`/admin/analytics`) shows visitor numbers for the public site. It is visible to every signed-in admin. The decision behind it is in [ADR 0007](adr/0007-cloudflare-web-analytics.md).

## What it shows

For the last 7, 30 or 90 days:

- Page views and visits.
- A bar chart of page views per day (UTC days, with a bar for every day, zero or not).
- Top pages, countries and referrers.

The numbers come from Cloudflare Web Analytics. The page asks Cloudflare's GraphQL Analytics API for them each time it loads. Nothing is stored in our database.

## How it works

- **Collecting:** Cloudflare injects its analytics beacon into the site's pages by itself. The site has no script for it. This is set under *Web Analytics → Manage site* in the Cloudflare dashboard.
  - The setting in use is **Enable, excluding visitor data in the EU**. Visitors from the EEA, the UK and Switzerland are not counted.
  - Do not add the beacon script to the code as well. Every visit would be counted twice.
- **Reading:** `src/server/services/web-analytics.ts` sends one GraphQL query for the totals, the daily series and the three top lists.
- **Page:** `src/app/admin/(panel)/analytics/page.tsx` renders the result. If the settings below are missing, it shows a "not connected yet" notice. If Cloudflare returns an error, it shows the error text.

## Setup

The page needs three values.

| Name | What it is |
|---|---|
| `CF_ACCOUNT_ID` | The Cloudflare account ID. It is in the dashboard URL. |
| `CF_WEB_ANALYTICS_SITE_TAG` | The site tag of the `shelterhousinglimited.com` Web Analytics site. It is in that site's overview URL as `siteTag~in=...`. |
| `CF_ANALYTICS_API_TOKEN` | An API token that can read account analytics. |

Create the token in *My Profile → API Tokens → Create Token → Create Custom Token*. It needs only **Account → Account Analytics → Read**, for the one account. Extra permissions work but are not needed, so leave them off.

Where to put the values:

- **Locally:** `.env`, and `.dev.vars` for `npm run preview`. Both are git-ignored.
- **Production:** the Worker, with `npx wrangler secret put <name>` for each one. Secrets apply on the next request, with no rebuild.

Secrets never go in chat, issues or commits.

## Reading the numbers

- **They are estimates.** Cloudflare samples this data, so the counts come in round steps and will not match the Cloudflare dashboard exactly.
- **Bots are counted.** Bots that run JavaScript load the beacon and look like visitors. When this was set up, most Singapore traffic was automated: about 87% of its requests had no recognisable browser, spread over many cloud-hosted IPs. Do not read the country list as a picture of real customers.
- **No IP addresses.** Web Analytics does not record them. Cloudflare's *Security → Analytics* page for the zone shows client IPs for the last 24 hours on the free plan.
- **No clicks.** It counts page loads. Button clicks, such as phone or WhatsApp, are not tracked.
- **Top pages only shows `/`** so far. This may only be because there was little data, or because navigation inside the page is not recorded as separate pages. Check again once there is more traffic.

## Troubleshooting

| What you see | Likely cause |
|---|---|
| "Analytics isn't connected yet" | One of the three values is missing in the environment the page runs in. |
| "Couldn't load analytics: Cloudflare Analytics API returned 4xx" | The token is wrong, expired or missing the Account Analytics read permission. |
| "Cloudflare returned no account data" | `CF_ACCOUNT_ID` is wrong, or the token is for another account. |
| All zeros | `CF_WEB_ANALYTICS_SITE_TAG` is wrong, or no visits have been recorded in the range. |

## Not built

- Bot filtering. Cloudflare's own dashboard has an "exclude bots" filter. The page does not use it yet.
- A list of the busiest client IPs. It would need the zone ID and Cloudflare's HTTP request data, and the free plan keeps about a day of it.
- Custom click events. These would need our own table in the database.

## Cost

Everything here is free: Web Analytics, the GraphQL API and the token. Reading analytics does not use R2. The account's other services (Workers, R2) have their own limits. See [ADR 0002](adr/0002-cloudflare-hosting-storage-email.md).
