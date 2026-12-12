# API reference

HTTP endpoints of the Shelter Housing Ltd website. All are Next.js route handlers under `src/app`, running on Cloudflare Workers. There are four groups:

| Group | Base path | Who can call it |
| --- | --- | --- |
| [Public](#public-endpoints) | `/api/inquiries`, `/media/*` | Anyone |
| [Auth](#auth-endpoints) | `/api/auth/*` | Anyone (sign-in), signed-in admins (the rest) |
| [Admin](#admin-endpoints) | `/api/admin/*` | Signed-in admins; some routes Owners only |

Production origin: `https://www.shelterhousinglimited.com`.

A machine-readable OpenAPI 3.1 version of this reference is in [`openapi.yaml`](./openapi.yaml). Open it in Swagger Editor or Swagger UI to browse and try the endpoints.

## Conventions

- **Bodies are JSON** (`Content-Type: application/json`), except file uploads, which send the raw file as the body.
- **Ids** are UUIDs. A malformed id returns `404`, not `400`.
- **Timestamps** are ISO 8601 strings in UTC.
- **Success** responses are the resource, or `{ "ok": true }` for actions. Deletes return `204` with no body.
- **Errors** are `{ "error": "message" }`. Validation errors (`400`) also carry `fieldErrors`, keyed by field name, with one message per field:

  ```json
  { "error": "Please fix the highlighted fields.", "fieldErrors": { "title": "Title is required" } }
  ```

| Status | Meaning |
| --- | --- |
| `400` | Invalid JSON body or failed validation (`fieldErrors` present for validation) |
| `401` | No admin session. `Sign in required.` |
| `403` | Signed in, but the role does not allow it (or captcha failed on `/api/inquiries`) |
| `404` | The resource does not exist, or the id is malformed |
| `409` | Conflict with current state: duplicate, last Owner, or a stale reorder list |
| `413` | Body or file too large |
| `429` | Rate limited (auth endpoints) |

---

## Public endpoints

### `POST /api/inquiries`

Submits the contact form. The inquiry is stored and a notification email goes to the company inbox. Source: `src/app/api/inquiries/route.ts`, `src/server/http/inquiries.ts`.

**Body** (max 32 KB)

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | Required, 1–100 characters |
| `email` | string | Required, valid email, up to 254 characters |
| `phone` | string | Optional. Empty or 7–20 characters of digits, spaces, `-`, `+`, `(`, `)` |
| `message` | string | Required, 10–5000 characters |
| `turnstileToken` | string | Required. Cloudflare Turnstile token from the widget |
| `website` | string | Honeypot. Leave empty: a non-empty value is silently accepted and discarded |

**Responses**

| Status | Body |
| --- | --- |
| `201` | `{ "message": "Thank you! Your message has been received. We'll be in touch soon." }` |
| `400` | `{ "error": "...", "fieldErrors": { ... } }`, or `{ "error": "Invalid request." }` for malformed JSON |
| `403` | Turnstile verification failed |
| `413` | `{ "error": "The message is too large." }` |

The client IP (`cf-connecting-ip`) is passed to Turnstile for verification.

### `GET /media/{...key}`

Serves project photos and brochures from the R2 bucket (`MEDIA` binding). Source: `src/app/media/[...key]/route.ts`.

`key` is the object key stored on the project (for example `projects/<id>/<file>.jpg`). Keys are never reused: a replacement gets a new key, so every response is `Cache-Control: public, max-age=31536000, immutable`.

**Query parameters** (photos only)

| Param | Description |
| --- | --- |
| `w` | Target width. Must be one of `32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840` |
| `q` | Quality. Must be `75` (the default when omitted) |

With `w`, the photo is resized (`fit: scale-down`) and returned as AVIF or WebP when the `Accept` header allows it, otherwise JPEG. `Vary: Accept` is set. Other widths or qualities return `400 Unsupported size`, so nobody can run up image-transformation costs. If resizing is unavailable or the object is not a JPEG, PNG or WebP photo, the original is returned.

| Status | Meaning |
| --- | --- |
| `200` | The file |
| `304` | Conditional request (`If-None-Match` etc.) matched |
| `400` | Unsupported `w` or `q` |
| `404` | No such object |

---

## Auth endpoints

### `/api/auth/*`

[Better Auth](https://www.better-auth.com) handles everything under this path (`GET` and `POST`). Source: `src/app/api/auth/[...all]/route.ts`, config in `src/server/auth/better-auth.ts`. See ADR 0004.

Sign-in is **email and password only**. There is no sign-up: an Owner creates accounts through [`POST /api/admin/admins`](#post-apiadminadmins).

Enabled endpoints the admin panel uses:

| Endpoint | Purpose |
| --- | --- |
| `POST /api/auth/sign-in/email` | Sign in with `{ email, password }`. Sets the session cookie |
| `POST /api/auth/sign-out` | End the session |
| `GET /api/auth/get-session` | The current session, or `null` |
| `POST /api/auth/change-password` | Change your own password (`currentPassword`, `newPassword`) |

Everything else Better Auth offers is switched off and returns `404`: sign-up, social sign-in, password reset, email verification, profile and email changes, account linking, token endpoints.

**Behaviour**

- A valid password is not enough: the person must also be on the admin allowlist, or sign-in fails with code `not_allowed` (`403`).
- Passwords: 12 characters minimum, 72 bytes maximum.
- Sessions last 7 days, refreshed daily, stored in the database. Removing someone deletes their sessions, so they are signed out on their next request.
- Rate limits: sign-in and change-password allow 10 attempts per 15 minutes; everything else 100 per minute. Exceeding them returns `429`.

---

## Admin endpoints

All `/api/admin/*` routes need a signed-in admin (session cookie from sign-in) and are wrapped by `adminRoute` (`src/server/auth/session.ts`, `src/server/auth/guard.ts`). Without a session they return `401`. Roles:

- **Admin** can do everything except manage people and delete inquiries.
- **Owner** can do everything. Routes marked **Owner** return `403` to Admins.

Every change to a project or testimonial is written to the audit log, and public pages are revalidated when published content changes.

### Session

#### `GET /api/admin/me`

The signed-in admin, to check session and role.

```json
{ "email": "owner@example.com", "name": "Owner Name", "role": "owner" }
```

### Projects

A project has a `status` of `ongoing`, `completed` or `upcoming`, and a separate `published` flag. New projects start as unpublished drafts.

#### `GET /api/admin/projects`

Every project, drafts included, in display order.

```json
[
  {
    "id": "uuid", "slug": "bashundhara-residency", "title": "Bashundhara Residency",
    "location": "Bashundhara R/A", "status": "ongoing", "published": true,
    "featured": false, "sortOrder": 0, "updatedAt": "2026-12-01T10:00:00.000Z",
    "coverKey": "projects/<id>/<file>.jpg"
  }
]
```

#### `POST /api/admin/projects`

Creates a draft. Returns `201` with the new project.

**Body**

| Field | Type | Rules |
| --- | --- | --- |
| `title` | string | Required, up to 120 characters |
| `slug` | string \| null | Lowercase letters, numbers and single hyphens, up to 80. Empty or omitted: generated from the title |
| `location` | string | Required, up to 200 |
| `status` | string | Required: `ongoing`, `completed` or `upcoming` |
| `featured` | boolean | Default `false` |
| `landArea`, `buildingHeight`, `floors`, `completionDate`, `elevator`, `parking` | string \| null | Free text, up to 200. Empty becomes `null` |
| `fullAddress` | string \| null | Up to 500 |
| `units` | integer \| null | 0–100000 |
| `flatSizes` | string[] | Up to 30 entries, each 1–60 characters. Default `[]` |

`400` with `fieldErrors.slug` if the slug is already used by another project, or the title has no letters or numbers and no slug was given.

#### `GET /api/admin/projects/{id}`

The full project for editing: every field above plus `id`, `published`, `sortOrder`, `brochureKey`, `firstPublishedAt`, `createdAt`, `updatedAt`, and `slugLocked` (`true` once the project has ever been published).

#### `PUT /api/admin/projects/{id}`

Saves the whole form (same body as create). Returns the updated project. Once a project has been published, its `slug` can't change (`400`, `fieldErrors.slug`), because the URL may already be shared or indexed.

#### `DELETE /api/admin/projects/{id}`

Deletes the project, its photo rows, and (best effort) its files in R2. Returns `204`.

#### `POST /api/admin/projects/{id}/publish`
#### `POST /api/admin/projects/{id}/unpublish`

Show or hide the project on the public site. No body. Returns `{ "ok": true }`. Calling either when the project is already in that state does nothing.

#### `PUT /api/admin/projects/{id}/featured`

**Body** `{ "featured": true }`. Returns `{ "ok": true }`.

#### `PUT /api/admin/projects/order`

Sets the display order. **Body** `{ "ids": ["uuid", ...] }`, which must list **every** project exactly once. A list that is out of date (a project was added or removed meanwhile) returns `409`; reload and retry.

### Project photos and brochure

Uploads send the **raw file as the request body** (not multipart). Set `Content-Type` to the file's type, though the server detects the real type from the file's first bytes and ignores the header and file name.

| Kind | Types | Max size |
| --- | --- | --- |
| Photo | JPEG, PNG, WebP | 10 MB |
| Brochure | PDF | 20 MB |

Oversized files return `413` (reading stops once the limit passes). An empty file or wrong type returns `400` with `fieldErrors.file`.

#### `GET /api/admin/projects/{id}/images`

The gallery, in order.

```json
[{ "id": "uuid", "key": "projects/<id>/<file>.jpg", "alt": "...", "sortOrder": 0, "isCover": true }]
```

#### `POST /api/admin/projects/{id}/images`

Body is the photo. Added to the end of the gallery. Returns `201` with the new image object. The first photo of a project becomes its cover.

#### `DELETE /api/admin/projects/{id}/images/{imageId}`

Removes a photo and deletes its file. If it was the cover, the next photo in order becomes the cover. Returns `204`.

#### `POST /api/admin/projects/{id}/images/{imageId}/cover`

Makes this photo the cover. No body. Returns `{ "ok": true }`.

#### `PUT /api/admin/projects/{id}/images/order`

**Body** `{ "ids": ["uuid", ...] }`, which must list **every** photo of the project once. A stale list returns `409`.

#### `PUT /api/admin/projects/{id}/brochure`

Body is the PDF. Replaces any previous brochure (the old file is deleted). Returns `{ "brochureKey": "..." }`.

#### `DELETE /api/admin/projects/{id}/brochure`

Removes the brochure. Returns `204`, also when there was none.

### Testimonials

Same draft, publish and order controls as projects.

#### `GET /api/admin/testimonials`

Every testimonial, drafts included, in display order.

#### `POST /api/admin/testimonials`

Creates a draft. Returns `201` with the testimonial.

| Field | Type | Rules |
| --- | --- | --- |
| `quote` | string | Required, up to 1000 characters |
| `author` | string | Required, up to 100 |
| `role` | string \| null | Optional, up to 120 (for example "Bashundhara Residency Owner") |

The same author can't have the exact same quote twice.

#### `GET /api/admin/testimonials/{id}`
#### `PUT /api/admin/testimonials/{id}`
#### `DELETE /api/admin/testimonials/{id}`

Read, update (`{ quote, author, role }`, returns `{ "ok": true }`) and delete (`204`).

#### `POST /api/admin/testimonials/{id}/publish`
#### `POST /api/admin/testimonials/{id}/unpublish`

No body. Returns `{ "ok": true }`.

#### `PUT /api/admin/testimonials/order`

**Body** `{ "ids": ["uuid", ...] }`, listing every testimonial once. Stale lists return `409`.

### Inquiries (inbox)

Messages from the contact form.

#### `GET /api/admin/inquiries`

Newest first, 50 per page.

| Query | Description |
| --- | --- |
| `status` | `new`, `contacted` or `closed`. Other values are ignored |
| `before` | ISO time. Pass the last row's `receivedAt` to get the next page |

```json
[{
  "id": "uuid", "name": "...", "email": "...", "phone": null, "message": "...",
  "status": "new", "receivedAt": "2026-12-01T10:00:00.000Z", "notificationSent": true
}]
```

#### `GET /api/admin/inquiries/{id}`

One inquiry (same shape).

#### `PATCH /api/admin/inquiries/{id}`

**Body** `{ "status": "new" | "contacted" | "closed" }`. Returns `{ "ok": true }`.

#### `DELETE /api/admin/inquiries/{id}` — **Owner**

Permanently deletes an inquiry, so leads don't disappear by accident. Returns `204`; Admins get `403`.

### Activity (audit log)

#### `GET /api/admin/audit`

Newest first, 50 per page. The log is append-only: the database refuses updates and deletes.

| Query | Description |
| --- | --- |
| `before` | ISO time. Pass the last entry's `at` for the next page |

```json
[{
  "id": "uuid", "at": "2026-12-01T10:00:00.000Z", "actorEmail": "owner@example.com",
  "action": "update", "entityType": "project", "entityId": "uuid",
  "entityLabel": "Bashundhara Residency", "changedFields": ["title", "featured"]
}]
```

`action` is `create`, `update`, `publish`, `unpublish`, `reorder` or `delete`. `entityType` is `project` or `testimonial`. `entityId` is `null` for list-wide actions such as reordering. `entityLabel` is the title at the time, so entries stay readable after a delete.

### Team (admin access) — **Owner** only

Who may sign in. Every route here returns `403` to Admins. The `{email}` segment may be percent-encoded (`%40` for `@`).

#### `GET /api/admin/admins`

The allowlist: Owners first, then by email.

```json
[{ "email": "...", "role": "owner", "addedBy": null, "addedAt": "2026-12-01T10:00:00.000Z", "name": "...", "image": null }]
```

#### `POST /api/admin/admins`

Adds a person and creates their account. Returns `201` `{ "ok": true }`.

| Field | Type | Rules |
| --- | --- | --- |
| `name` | string | Required, up to 100 |
| `email` | string | Required, valid. Lowercased |
| `role` | string | `owner` or `admin` |
| `password` | string | Starting password: 12+ characters, 72 bytes at most. Pass it on to the person; they can change it |

`409` if that email already has access.

#### `PATCH /api/admin/admins/{email}`

**Body** `{ "role": "owner" | "admin" }`. Returns `{ "ok": true }`. `409` if it would leave no Owner.

#### `PUT /api/admin/admins/{email}/password`

**Body** `{ "password": "..." }`. Sets a new password (same rules as above) and signs the person out everywhere. Returns `{ "ok": true }`; `404` if they aren't on the list.

#### `DELETE /api/admin/admins/{email}`

Removes access and ends their sessions. Returns `204`. `404` if not on the list; `409` if they are the last Owner (`There must always be at least one Owner. Make someone else an Owner first.`).

---

## Quick reference

| Method | Path | Role |
| --- | --- | --- |
| `POST` | `/api/inquiries` | Public |
| `GET` | `/media/{...key}` | Public |
| `GET`, `POST` | `/api/auth/*` | Public / signed in |
| `GET` | `/api/admin/me` | Admin |
| `GET`, `POST` | `/api/admin/projects` | Admin |
| `GET`, `PUT`, `DELETE` | `/api/admin/projects/{id}` | Admin |
| `POST` | `/api/admin/projects/{id}/publish`, `/unpublish` | Admin |
| `PUT` | `/api/admin/projects/{id}/featured` | Admin |
| `PUT` | `/api/admin/projects/order` | Admin |
| `GET`, `POST` | `/api/admin/projects/{id}/images` | Admin |
| `DELETE` | `/api/admin/projects/{id}/images/{imageId}` | Admin |
| `POST` | `/api/admin/projects/{id}/images/{imageId}/cover` | Admin |
| `PUT` | `/api/admin/projects/{id}/images/order` | Admin |
| `PUT`, `DELETE` | `/api/admin/projects/{id}/brochure` | Admin |
| `GET`, `POST` | `/api/admin/testimonials` | Admin |
| `GET`, `PUT`, `DELETE` | `/api/admin/testimonials/{id}` | Admin |
| `POST` | `/api/admin/testimonials/{id}/publish`, `/unpublish` | Admin |
| `PUT` | `/api/admin/testimonials/order` | Admin |
| `GET` | `/api/admin/inquiries` | Admin |
| `GET`, `PATCH` | `/api/admin/inquiries/{id}` | Admin |
| `DELETE` | `/api/admin/inquiries/{id}` | Owner |
| `GET` | `/api/admin/audit` | Admin |
| `GET`, `POST` | `/api/admin/admins` | Owner |
| `PATCH`, `DELETE` | `/api/admin/admins/{email}` | Owner |
| `PUT` | `/api/admin/admins/{email}/password` | Owner |
