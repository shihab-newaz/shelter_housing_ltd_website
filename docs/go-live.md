# Go-live checklist

Taking the new site live on `www.shelterhousinglimited.com` (ticket #12).

Work through the steps in order and tick each one off. Each step says who does it:
- **Owner** means someone with the company's Cloudflare, Google and domain accounts.
- **Dev** means whoever deploys.

Secrets never go in chat, issues or commits. They go only in the git-ignored local files (`.env`, `.dev.vars`), or into the Worker with `npx wrangler secret put`.

## 1. Accounts and services

- [ ] **Owner: Cloudflare DNS.** Add `shelterhousinglimited.com` to Cloudflare and switch the nameservers at the registrar.
  - The domain stays registered where it is.
  - Wait until Cloudflare shows the zone as **Active**.
  - Both the Workers custom domain and sending email need this.
- [ ] **Owner: Email sending.**
  - In the Cloudflare dashboard's Email Service section, onboard `shelterhousinglimited.com`. Or run `npx wrangler email sending enable shelterhousinglimited.com`.
  - Let it add its DNS records: SPF, DKIM and DMARC.
- [ ] **Owner: Gmail destination.**
  - Add `shelterhousinglimited@gmail.com` as a verified destination address.
  - Click the link in the verification email.
  - On the free plan, email can only go to verified addresses.
- [ ] **Owner: Google sign-in client.**
  - In Google Cloud console, open *APIs & Services → Credentials → Create credentials → OAuth client ID*, type **Web application**.
  - Authorized redirect URI: `https://www.shelterhousinglimited.com/api/auth/callback/google`.
  - Add `http://localhost:8787/api/auth/callback/google` and `http://localhost:3000/api/auth/callback/google` too if the same client is used locally.
  - The consent screen needs only the app name and support email; the scopes are the defaults (`openid email profile`).
- [ ] **Owner: Turnstile.**
  - In Cloudflare, open *Turnstile → Add widget*.
  - Hostnames: `shelterhousinglimited.com` and `www.shelterhousinglimited.com`.
  - Mode: **Managed**.
  - Keep the site key and the secret key.
- [ ] **Dev: Neon.**
  - Production uses the project's main branch.
  - Copy its **pooled** connection string.
  - Development and preview should use a separate Neon branch, so test data never reaches production.
- [ ] **Dev: Cloudflare resources** from `wrangler.jsonc`. Create any that don't exist yet:
  - [ ] `npx wrangler r2 bucket create shelter-media` (photos and brochures)
  - [ ] `npx wrangler r2 bucket create shelter-next-cache` (OpenNext page cache)
  - [ ] the D1 database `shelter-next-tag-cache`. Its id is already in `wrangler.jsonc`; check it with `npx wrangler d1 list`.
  - [ ] The Images binding needs no setup. Its free allowance is 5,000 unique transformations a month.
- [ ] **Owner: decide the first Owner's email**: the Google account that will manage the team.

## 2. Worker secrets and build settings

- [ ] **Dev:** set the secrets on the Worker. Each command prompts for the value, so nothing lands in your shell history:

  ```sh
  npx wrangler secret put DATABASE_URL         # Neon pooled connection string (production)
  npx wrangler secret put AUTH_SECRET          # openssl rand -base64 32 (a new one, not the local one)
  npx wrangler secret put AUTH_GOOGLE_ID
  npx wrangler secret put AUTH_GOOGLE_SECRET
  npx wrangler secret put OWNER_EMAIL
  npx wrangler secret put TURNSTILE_SECRET_KEY # the production Turnstile secret
  ```

- [ ] **Dev:** connect the repo to **Workers Builds**, so Cloudflare builds and deploys every push to the `production` branch.
  - Go to the Worker's **Settings → Build**:

    | Setting | Value |
    | --- | --- |
    | Git repository | `shihab-newaz/shelter_housing_ltd_website` |
    | Production branch | `production` |
    | Build command | `npx opennextjs-cloudflare build` |
    | Deploy command | `npx opennextjs-cloudflare deploy` (it also fills the page cache; plain `wrangler deploy` doesn't) |
    | Root directory | `/` |
    | API token | a token that is still valid ("Create new token" if it says unavailable) |
    | Build variables | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (the production site key), `NEXT_PUBLIC_CLOUDINARY_VIDEO_MOBILE`, `NEXT_PUBLIC_CLOUDINARY_VIDEO_DESKTOP`, optionally `NEXT_PUBLIC_MEDIA_BASE_URL` |

  - `NEXT_PUBLIC_*` values are built into the page code, so changing one needs a new build.
  - Turnstile's test keys must not reach production: they accept everyone.
  - **"Retry build" rebuilds the same commit.** To build new code, push to `production`.
  - Deploying by hand with `npm run deploy` also works, but the OpenNext build copies variables from `.env` into the Worker's code. So deploy only from a checkout whose `.env` holds just the public values above, or a local `DATABASE_URL` or `AUTH_SECRET` would be built into the deployed script.

## 3. Database and content

- [ ] **Dev:** apply the migrations to production with `DATABASE_URL_UNPOOLED=<production direct connection> DATABASE_URL=<production pooled> npm run db:migrate`.
  - Migrations prefer the direct (unpooled) connection.
  - When `DATABASE_URL` is set in the shell, `.env` is not read, so local values can't sneak in.
- [ ] **Dev:** run the production seed with `DATABASE_URL=<production> npm run db:seed -- --remote`.
  - It copies the 22 projects into Neon and their photos and brochures into the real R2 bucket.
  - It also loads the 3 testimonials, all published.
  - It's safe to re-run.
  - `--remote` needs `npx wrangler login`.

## 4. Deploy and domain

- [ ] **Dev:** deploy by pushing to `production`: `git push origin main:production` once the admin panel is merged into `main`. Then watch the build under the Worker's **Deployments**.
- [ ] **Dev:** run the smoke tests against the deployment's `*.workers.dev` URL **before** the domain points at it:

  ```sh
  SMOKE_BASE_URL=https://shelter-housing-ltd-website.<account>.workers.dev npm run test:smoke
  ```

  - The contact test needs Turnstile's test keys, so run it against a preview build made with them, or expect it to fail at the Turnstile check on a production build.
  - It submits one real inquiry, named "Smoke Test (please ignore)". Delete it from the admin inbox afterwards.
- [ ] **Owner/Dev: custom domain.**
  - In Cloudflare, go to *Workers & Pages → shelter-housing-ltd-website → Settings → Domains & Routes*.
  - Add `www.shelterhousinglimited.com`, and redirect the bare `shelterhousinglimited.com` to it.
  - Cloudflare issues the HTTPS certificate.

## 5. After go-live

- [ ] **Owner:** sign in at `/admin` with the first Owner's Google account, then add the other admins under **Team**.
- [ ] **Owner:** send a test message through the contact form and confirm it reaches the company Gmail, with a working "Open in the admin inbox" link.
- [ ] **Dev:** check the limits and record the results below:
  - [ ] **CPU time:** in Cloudflare open *Workers → Metrics*, browse the home page, a project page and the admin pages, then check the CPU time at p50 and p99. The free plan allows 10 ms per request.
  - [ ] **Bundle size:** the size `npm run deploy` reports. The free plan allows 3 MiB gzipped.
- [ ] **Dev:** delete the hardcoded content the seed no longer needs (`src/constants/projects.ts`, `src/constants/testimonials.ts` and the bundled project photos and brochures in `src/assets/`). Then confirm `npm run build` and `npm test` still pass.
- [ ] **Owner:** delete or rotate the development Google client secret and `AUTH_SECRET` if they were ever shared outside `.env`.

## Limits check

| Check | Limit (free plan) | Result | When |
| --- | --- | --- | --- |
| Worker bundle | 3 MiB gzipped | 2,060 KiB gzipped (10,039 KiB raw), from `wrangler deploy --dry-run` | December 2026, before go-live |
| CPU time per request | 10 ms | _to record after go-live_ | |
