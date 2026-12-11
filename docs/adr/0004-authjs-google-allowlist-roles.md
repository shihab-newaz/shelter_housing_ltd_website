# 4. Admin sign-in with an allowlist and Owner/Admin roles

- Status: Accepted, revised twice:
  - Auth.js v5 replaced by Better Auth: see [Revision 1](#revision-2026-12-10-better-auth-instead-of-authjs).
  - Google sign-in replaced by email and password: see [Revision 2](#revision-2-2026-12-10-email-and-password-instead-of-google). **Revision 2 is the current design;** the Google-specific parts below are superseded.
- Date: 2026-12-09, revised 2026-12-10

## Context

Several staff members need access to the admin panel. Public sign-up must not be possible. Constraints:

- **Auth.js** was the library chosen at first. Since the revision it is **Better Auth**.
- The Auth.js Credentials provider has no sign-up, password-reset or invite flows, and works only with JWT sessions.
- Password hashing (bcrypt or argon2) would exceed the Workers free plan's 10 ms CPU limit.
- Magic links would need every admin to be verified as a destination address in the Cloudflare dashboard, because of the free-plan email limit.
- The company already uses Google (Gmail).

## Decision

- **Better Auth** (originally Auth.js v5) with the **Google** provider only. No email/password sign-in.
- **Allowlist:** a Google sign-in only works if Google has verified the email and that email is in the `admins` allowlist table. It is checked before a user record is created (Better Auth's `user.validateUserInfo`), so strangers' profiles are never stored, again on every later Google sign-in, and once more before any session is created (`databaseHooks.session.create.before`). Owners manage the allowlist in the admin panel.
- **Roles:** `owner` and `admin`.
  - **Owner:** everything, plus managing admin accounts and deleting inquiries.
  - **Admin:** manages projects, testimonials and inquiry status, but not users, and cannot delete inquiries.
- **Sessions:** database sessions stored in Neon through Better Auth's Drizzle adapter, with no cookie cache. Every request reads the session and the role from the database, so removing an admin (which also deletes their sessions) takes effect on their next request.
- **No Google tokens stored:** we only need to know who signed in, so Google's access, refresh and ID tokens are blanked before the account row is written, and not updated on later sign-ins.
- **Bootstrap:** the first Owner is set with the `OWNER_EMAIL` environment variable, honoured only while the allowlist has no Owner.
- **Audit log:** every create, update, delete and publish on projects and testimonials is written to an append-only audit table (who, what, when, entity) and shown as an activity list. There is no undo.

## Consequences

- There are no passwords to store, reset or hash, and no email sending is needed to sign in.
- Adding an admin happens entirely in the app, with no Cloudflare dashboard access needed.
- Admins need a Google account. If someone without one needs access, we would add a magic-link provider later, which brings back the verified-destination limit.
- Every admin API route and server action checks the role on the server. Hiding parts of the UI is not enough on its own.
- Each admin request makes a few small database reads (session, user, role). That is acceptable for a handful of admins.

## Revision (2026-12-10): Better Auth instead of Auth.js

The decision above was first made with **Auth.js v5** (`next-auth@5.0.0-beta.32` with `@auth/drizzle-adapter`). Before anyone had signed in, we switched to **Better Auth** (`better-auth` 1.7) because:

- Auth.js v5 never left beta. Its last release, `5.0.0-beta.32`, was on 2026-07-20.
- Auth.js is now maintained by the Better Auth team, which recommends Better Auth for new projects.
- Better Auth is actively released (1.7.30 on 2026-12-07) and has first-class hooks for what we need: rejecting a user before they are stored, and vetoing session creation.

Nothing else in the decision changed: Google only, the allowlist, the roles, database sessions and the bootstrap Owner. Migration `0003_better_auth` replaced the (empty) Auth.js tables with Better Auth's `users`, `sessions`, `accounts` and `verifications`. The environment variable names (`AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `OWNER_EMAIL`) were kept, and the Google redirect URI path is still `/api/auth/callback/google`.

## Revision 2 (2026-12-10): email and password instead of Google

Before anyone had signed in, we dropped Google sign-in. Creating the OAuth client now needs a Google Cloud billing account with prepayment, which is not worth it for a handful of admins.

**Decision:**

- **Email and password only**, through Better Auth's `emailAndPassword` with `disableSignUp`. There is no public sign-up and no reset-by-email.
- **Accounts are created by people, not by signing up:**
  - The first Owner (the superadmin) is created with `npm run admin:create-owner`, which refuses once any Owner exists. This replaces `OWNER_EMAIL`.
  - Owners add everyone else on the Team page with a name, email, role and starting password, which they pass on privately.
  - Everyone can change their own password at `/admin/account`, which signs out their other sessions.
  - An Owner can set a new password for someone who forgot theirs, which signs that person out everywhere.
- **Hashing in Postgres:** passwords are hashed with bcrypt (cost 10) by Neon's `pgcrypto` extension (`crypt`, `gen_salt('bf')`), passed to Better Auth as a custom `password.hash` / `password.verify`. This keeps the slow hash off the Worker, which answers the original objection that hashing would break the 10 ms CPU limit. The password travels to Neon over TLS as a query parameter and is never logged.
- **Passwords:** at least 12 characters, at most 72 bytes (bcrypt's limit).
- **Rate limiting:** Better Auth's limiter, stored in the `rate_limits` table because a Worker's memory isn't shared. Sign-in and change-password allow 10 attempts per IP (`cf-connecting-ip`) per 15 minutes.
- **Unchanged:** the allowlist (checked again before every session is created), the roles, database sessions with no cookie cache, and the audit log. Removing someone now deletes their user row, so their password and sessions go with it.

**Consequences:**

- There is a password store to protect. It is bcrypt in Neon, and the database is already the most sensitive thing we hold.
- No email is needed to sign in. Forgotten passwords go through an Owner, which is fine for a small team; if the last Owner forgets theirs, a developer runs a one-off SQL update or deletes the Owner and reruns the script.
- `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` and `OWNER_EMAIL` are no longer used. Migration `0007_password_sign_in` adds `pgcrypto` and `rate_limits`.
