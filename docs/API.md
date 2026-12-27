# API Reference

Base URL: `http://localhost:3000` (configurable via `VITE_API_URL`)

---

## Health

### `GET /health`

Returns server & database status.

```json
{ "status": "ok", "timestamp": "...", "environment": "development" }
```

---

## Trainer Signup

### `POST /api/trainers/signup`

**Headers:** `Content-Type: application/json`

**Body:**

```json
{
  "email": "trainer@example.com",
  "password": "SecurePass123!",
  "fullName": "John Trainer",
  "department": "ICT"
}
```

**Valid departments:** ICT, Business, Automotive, Hospitality, Construction, Tourism, Health, Agriculture, Other

**Password rules:** 8+ chars, uppercase, lowercase, number

**201 Success:**

```json
{
  "id": "uuid",
  "email": "trainer@example.com",
  "fullName": "John Trainer",
  "department": "ICT",
  "createdAt": "2026-...",
  "isVerified": true,
  "isAdmin": false,
  "token": "signed-jwt"
}
```

**400 Errors:** `Email already registered`, `Password must be at least 8 characters with uppercase, lowercase, and a number`, `Department must be one of: ...`, `Email format is invalid`, `Password is required`, `Full name is required`

---

## Trainer Signin

### `POST /api/trainers/signin`

**Body:**

```json
{ "email": "trainer@example.com", "password": "SecurePass123!" }
```

**200 Success:** Same shape as signup response, including `token`.

**400/401 Errors:** `Email or password is incorrect`, `This account uses Google sign-in`

---

## Google Sign-In

### `POST /api/trainers/auth/google`

Verifies a Google Identity Services ID token against `GOOGLE_CLIENT_ID` and requires `email_verified: true`.

**Body:** `{ "credential": "<google-id-token>" }`

**200 Success (existing / linked account):** same `AuthResponse` shape as signin, including `token`.

**200 Success (first-time Google user — needs a department):**

```json
{
  "requiresProfile": true,
  "email": "trainer@example.com",
  "fullName": "Google Name",
  "googleSignupToken": "<short-lived-10m-token>"
}
```

**400/401 Errors:** `Google credential is required`, `Google sign-in failed`

### `POST /api/trainers/auth/google/complete`

**Body:**

```json
{
  "googleSignupToken": "<short-lived-token>",
  "department": "ICT",
  "fullName": "Optional Updated Name"
}
```

**201 Success:** `AuthResponse` with `token`.

**400/409 Errors:** `Invalid or expired Google signup token`, `Department must be one of: ...`, `Account already exists. Please sign in.`

> No email verification step exists: password signup immediately returns a session token; Google accounts are verified by Google.

---

## Authentication

Signup and signin return a signed JWT in the `token` field. The frontend stores it in
`localStorage` under `cbet_auth_token` and sends it on protected requests as:

```http
Authorization: Bearer <jwt>
```

`requireTrainerAuth` verifies the signature, expiry, issuer, and audience, then reloads the
trainer from the database before setting `req.trainerId` and `req.isAdmin`. Legacy
`x-trainer-id` requests are rejected.

---

## Trainer Profile

### `GET /api/trainers/me/profile`

**Headers:** `Authorization: Bearer <jwt>`

Returns the authenticated trainer's full profile.

### `GET /api/trainers/:id`

Public profile for any trainer.

### `PUT /api/trainers/:id`

**Headers:** `Authorization: Bearer <jwt>`

**Body:**

```json
{
  "fullName": "Updated Name",
  "department": "ICT",
  "bio": "...",
  "institution": "...",
  "contactEmail": "..."
}
```

---

## Resources

### `GET /api/resources`

**Query params:** `page`, `limit`, `department`, `resourceType`, `search`

Paginated list of approved resources. Each resource includes `priceKes` (integer, KES); `0` means free.

### `GET /api/resources/approved`

Alias for the approved-resource list above.

### `POST /api/resources/upload`

**Headers:** `Authorization: Bearer <jwt>`, `Content-Type: multipart/form-data`

**Fields:** `title`, `department`, `resourceType`, `description`, `tvetUnits`, `file`

`tvetUnits` maps to the legacy `cbet_units` database column; uploads with the old `cbetUnits`
field name are still accepted, and responses expose `tvetUnits`.

Accepts PDF, DOC, DOCX, PPT, and PPTX files up to 10 MB. Creates the resource with
`status: "pending_review"` and increments the trainer's `total_uploads`.

**201 Success:** the created resource object.

### `GET /api/trainers/me/resources`

**Headers:** `Authorization: Bearer <jwt>`

**Query params:** `page`, `limit`

Paginated list of all resources owned by the authenticated trainer, including pending and
rejected submissions.

### `GET /api/resources/:resourceId/rating`

Aggregate rating data (average, count, distribution).

### `GET/POST/PUT/DELETE /api/resources/:resourceId/reviews`

Review CRUD. Write operations require a Bearer token.

### `GET /api/resources/:resourceId/reviews/:reviewId`
### `PUT /api/resources/:resourceId/reviews/:reviewId`
### `DELETE /api/resources/:resourceId/reviews/:reviewId`

---

## Admin moderation

All admin endpoints require a Bearer token for a trainer whose `is_admin` flag is true.

### `GET /api/admin/resources/pending`

Returns `{ "data": [...], "stats": { "pending": 0, "approved": 0, "rejected": 0 } }`.

### `PUT /api/admin/resources/:resourceId/approve`

Approves a pending resource, sets `approval_date` and `approved_by`, and makes it public.

### `PUT /api/admin/resources/:resourceId/reject`

**Body:** `{ "reason": "optional moderation note" }`

Rejects a pending resource and records the reason for the owning trainer.

`409` is returned when the resource is no longer pending review.

### `GET /api/admin/resources`

**Query params:** `status` (`all`, `pending_review`, `approved`, `rejected`)

Returns all resources with trainer details, pricing, and
`{ pending, approved, rejected, paid }` stats.

### `PUT /api/admin/resources/:resourceId/pricing`

**Body:** `{ "priceKes": 500 }`

Sets a resource's one-time price in whole KES. `0` marks the material free. Prices are
bounded to integers from `0` to `1000000`.

---

## Material payments

### `POST /api/payments/mpesa/stk`

**Body:** `{ "resourceId": "uuid", "phone": "0712345678" }`

Starts an M-Pesa STK Push for a paid material. Kenyan phone numbers may be supplied as
`07...` or `2547...` and are normalised to `254...`. The response is `202` with
`purchaseId`, `checkoutRequestId`, and a customer message. An httpOnly access cookie is
set so the browser keeps the entitlement for this purchase.

`503` is returned until the M-Pesa sandbox/configuration variables are present.

### `POST /api/payments/mpesa/callback`

Daraja callback endpoint. Updates the matching `material_purchases` row to `completed`
or `failed`. Duplicate callbacks are idempotent.

### `GET /api/payments/materials/:resourceId/access`

**Query params:** `phone`

Returns `{ "purchased": true, "purchaseId": "...", "amountKes": 500, "paidAt": "..." }`
when the cookie or phone number owns a completed purchase. Otherwise returns
`{ "purchased": false }`. Learners can therefore recover access by entering the phone
number used at checkout.

### `GET /api/materials/:resourceId/download`

Streams the material file with `Content-Disposition: attachment` and increments
`download_count`. Free materials are public. Paid materials require either the purchase
cookie or the `phone` query parameter for a completed purchase; otherwise `403` with
`{ "error": "Payment required", "priceKes": 500 }` is returned.

The old `POST /api/analytics/download` tracking endpoint has been retired. Downloads are
counted only when the authorized download route serves the file.

---

## Leaderboard

### `GET /api/trainers/leaderboard`

**Query params:** `limit`

Top trainers by download count.

---

## Error Format

All errors follow:

```json
{ "error": "Human-readable message" }
```

HTTP status codes: 400 (validation), 401 (auth), 403 (forbidden), 404 (not found), 409 (invalid state), 500 (server)
