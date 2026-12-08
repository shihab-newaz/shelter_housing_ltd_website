# 4. Admin sign-in with Auth.js, Google, an allowlist and Owner/Admin roles

- Status: Accepted
- Date: 2026-12-09

## Context

Several staff members need access to the admin panel. Public sign-up must not be possible. Constraints:

- **Auth.js** is the chosen library.
- The Auth.js Credentials provider has no sign-up, password-reset or invite flows, and works only with JWT sessions.
- Password hashing (bcrypt or argon2) would exceed the Workers free plan's 10 ms CPU limit.
- Magic links would need every admin to be verified as a destination address in the Cloudflare dashboard, because of the free-plan email limit.
- The company already uses Google (Gmail).

## Decision

- **Auth.js v5** with the **Google** provider only.
- **Allowlist:** a Google sign-in only works if that email is in the `admin` allowlist table, checked in the `signIn` callback. Owners manage the allowlist in the admin panel.
- **Roles:** `owner` and `admin`.
  - **Owner:** everything, plus managing admin accounts and deleting inquiries.
  - **Admin:** manages projects, testimonials and inquiry status, but not users, and cannot delete inquiries.
- **Sessions:** database sessions stored in Neon through the Auth.js Drizzle adapter, so removing an admin takes effect immediately.
- **Bootstrap:** the first Owner is set with a seed script or environment variable.
- **Audit log:** every create, update, delete and publish on projects and testimonials is written to an append-only audit table (who, what, when, entity) and shown as an activity list. There is no undo.

## Consequences

- There are no passwords to store, reset or hash, and no email sending is needed to sign in.
- Adding an admin happens entirely in the app, with no Cloudflare dashboard access needed.
- Admins need a Google account. If someone without one needs access, we would add a magic-link provider later, which brings back the verified-destination limit.
- Every admin API route and server action checks the role on the server. Hiding parts of the UI is not enough on its own.
