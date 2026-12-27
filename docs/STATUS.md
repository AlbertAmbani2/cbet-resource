# Implementation Status

> Last updated: **2026-12-27** · Unified Google-first auth (no email verification) wired; Google OAuth Web Client ID required to activate live button

## Stage Summary

**Stage: per-material monetisation wired end to end in sandbox-ready form.**

The backend supports the publish loop (upload → pending review → admin approve/reject →
public catalogue) and the learner purchase loop (price set by admin → STK Push → callback
→ permanent entitlement → authorized download). Subscription UI/API/constants are gone;
the legacy subscription tables remain dormant and unused.

```
Landing · SignIn · Dashboard · Trainer Profile · Leaderboard · Resource Detail   ✅ wired
Upload · Admin Approve/Reject · Admin Pricing                                    ✅ wired
M-Pesa STK Push · Callback · Access Recovery · Paid Download                     ✅ wired (sandbox config required)
Subscription Plans                                                               ✅ removed
```

---

## Implemented & Wired End-to-End

| Area | Frontend | Backend | Notes |
| --- | --- | --- | --- |
| Unified signup / signin + Google | `AuthForm.tsx`, `GoogleSignInButton.tsx`, `AuthContext.tsx`, `SignInPage.tsx`, `TrainerSignupModal.tsx` | `POST /api/trainers/signup`, `/signin`, `/auth/google`, `/auth/google/complete` | Instant session on password signup, no email verification; Google ID-token login with department completion for first-time users; session in `localStorage` (`cbet_auth_token`, `trainerData`) |
| Trainer profile (me) | `DashboardPage.tsx` | `GET /api/trainers/me/profile` | Guarded by `requireTrainerAuth` |
| Trainer profile (public) | `TrainerProfilePage.tsx` | `GET /api/trainers/:id` | + `GET /:id/resources` |
| Profile update | `ProfileUpdateForm.tsx` | `PUT /api/trainers/:id` | `requireTrainerOwnership` |
| Resource browse | `ResourceBrowser.tsx` | `GET /api/resources` | Pagination, dept/type/search filters synced to URL |
| Resource detail | `ResourceDetailPage.tsx` | `GET /api/resources/:id` | + trainer + rating + price/free badge |
| Reviews | `ReviewsList.tsx`, `ReviewForm.tsx`, `ResourceReviewModal.tsx` | `GET/POST/PUT/DELETE /api/resources/:id/reviews` | Full CRUD |
| Ratings | `ReviewSummary.tsx`, `StarRating.tsx` | `GET /api/resources/:id/rating` | Average + distribution |
| Paid/free download | `MaterialDownloadButton.tsx`, `ResourceCard.tsx` | `GET /api/materials/:id/download` | Cookie/phone entitlement; old tracking endpoint retired |
| Leaderboard | `LeaderboardPage.tsx` | `GET /api/trainers/leaderboard` | Ranked by download count |
| Resource upload | `ResourceUploadPage.tsx` | `POST /api/resources/upload` | Multipart upload to private Supabase Storage (`materials`); `file_url` stores object path; row created as `pending_review`, default price `0` |
| My resources | `MyResourcesPage.tsx` | `GET /api/trainers/me/resources` | Owner sees all submission statuses |
| Admin moderation + pricing | `AdminPage.tsx` | `GET /api/admin/resources`, `PUT /:id/approve`, `/reject`, `/pricing` | Server-enforced `is_admin` guard; KES 0 = free |
| M-Pesa purchase | `MaterialPurchaseModal.tsx`, `src/lib/materialAccess.ts` | `POST /api/payments/mpesa/stk`, `/callback`, `GET .../access` | STK Push sandbox flow + phone access recovery |

### Infrastructure in place

- `src/lib/api.ts` — typed API client (`get`/`post`/`put`/`delete`/`upload`) with `ApiError` + Bearer token injection from `src/lib/authToken.ts`.
- `src/lib/queryClient.ts` — React Query client (TanStack Query v5).
- `src/routes/index.tsx` — all 8 routes, each wrapped in `ErrorBoundary` + `Suspense` via a `SafePage` wrapper.
- Route-level code splitting; `LandingSections` and `SparklesCore` (~295 kB) lazy-loaded.
- `server/src/db.ts` — 9 inline idempotent migrations: trainers, resources, downloads, legacy subscription/payment tables, reviews, trainer profile columns, plus material pricing and `material_purchases`. Legacy plan seeds remain but are unused.
- `server/src/seeds/resourceSeed.ts` — standalone seed script (`yarn seed:resources`).
- `ErrorBoundary` component with fallback UI.

---

## Subscription removal & per-material payments ✅

- `/dashboard/subscription`, `SubscriptionPage`, `SubscriptionSection`, `PAYMENT_PLANS`,
  `PAYMENT_PLAN_DETAILS`, and subscription API constants/types are removed.
- `subscriptions`, `payment_history`, and `payment_plans` tables/seeds remain in the DB
  only as dormant legacy data; no application code reads or writes them.
- Material price is the single monetisation source of truth: `resources.price_kes`, set
  by admins through `PUT /api/admin/resources/:id/pricing`.
- M-Pesa STK Push uses Node `fetch` against Daraja sandbox by default. Required env vars
  are listed in `server/.env.example`. No SDK dependency was added.
- The purchase cookie and phone-based lookup both resolve permanent access; no learner
  account is required.
- Raw `/uploads/*` static serving is removed. New uploads go to private Supabase Storage;
  downloads use short-lived signed URLs after entitlement checks. Legacy `/uploads/*` DB rows
  are supported only until `yarn migrate:storage` is run; `server/uploads` is not durable.

### Still required before live sandbox testing

- Set `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_PASSKEY`, `MPESA_SHORTCODE`,
  and a publicly reachable `MPESA_CALLBACK_URL` (local tunnel is fine).
- Production Daraja credentials, refunds, and card payments are out of scope.

---
- Set backend env vars on Render: `DATABASE_URL`, `PGSSLMODE=require`, `FRONTEND_URL`,
  `JWT_SECRET`, `JWT_EXPIRES_IN`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
  `SUPABASE_STORAGE_BUCKET`, `GOOGLE_CLIENT_ID`, and M-Pesa vars as needed.
  `SUPABASE_SERVICE_ROLE_KEY` must be a real service-role secret, never a publishable/anon key.
- Create a Google OAuth 2.0 Web Client ID with authorized origins `http://localhost:5173`
  and `https://tvet-resource.onrender.com`; set it in both `GOOGLE_CLIENT_ID` (backend) and
  `VITE_GOOGLE_CLIENT_ID` (frontend).
- Create private Supabase `materials` bucket.
- Deploy backend and confirm `GET /health` returns `status: ok`, `database: ready`.
- Set frontend `VITE_API_URL=https://<backend>.onrender.com` and `VITE_GOOGLE_CLIENT_ID`, then redeploy static site.
- Back up legacy rows, then run `cd server; yarn migrate:storage`.
- Confirm no new uploads land in `server/uploads` and downloads redirect to signed URLs.

## Implemented in the marketplace phase ✅

- `POST /api/resources/upload` accepts multipart files up to 10 MB, stores them under
  `server/uploads`, creates the row as `pending_review`, and increments `total_uploads`.
- `GET /api/trainers/me/resources` gives owners a status-aware list of their submissions.
- `GET /api/admin/resources/pending`, `PUT /api/admin/resources/:id/approve`, and
  `PUT /api/admin/resources/:id/reject` implement moderation with server-side role checks.
- `requireTrainerAuth` now verifies a signed Bearer token and reloads the trainer from the
  database; `requireAdmin` reads `trainers.is_admin`.

---

## Bugs — Found and Verified

These are confirmed defects, not speculation. The first was reproduced by running the
build; the rest were confirmed by tracing the code against the migration schema.

### B1 — The compiled backend cannot start (blocker) ✅ resolved

```
$ cd server && node dist/server.js
Error [ERR_MODULE_NOT_FOUND]: Cannot find module
'C:\...\server\dist\db' imported from C:\...\server\dist\controllers\signinController.js
```

`server/src/controllers/signinController.ts:2-3` imports `'../db'` and `'../passwordHelper'`
**without the `.js` extension**, while every other file in the server uses explicit
extensions. TypeScript's `moduleResolution: "bundler"` does not error on this, and `tsx`
(dev) resolves it — so the defect is invisible until you run the compiled output.

- `yarn dev` (tsx) → works
- `yarn build && yarn start` (node) → **crashes on boot**

**Fix:** add `.js` to both imports in `signinController.ts`, then rebuild.

### B2 — `approved_at` column does not exist (two call sites) ✅ resolved

Migration 2 creates `resources.approval_date` (`db.ts:101`) and no later migration adds
`approved_at`. Two places reference the non-existent column:

| Call site | Effect |
| --- | --- |
| `server/src/controllers/resourceController.ts:145` | `GET /api/resources/:id/stats` → SQL error → **500 on every call** |
| `server/src/seeds/resourceSeed.ts:217` | `yarn seed:resources` → INSERT fails → **the documented seed command cannot run** |

**Fix:** change both to `approval_date`, or add an idempotent `ALTER TABLE resources ADD
COLUMN IF NOT EXISTS approved_at TIMESTAMP` migration and use that name consistently.

### B3 — Moderation bypass on direct resource fetch ✅ resolved

`listResources` correctly filters `status = 'approved'` (`resourceController.ts:48`), but
`getResourceById` (`resourceController.ts:116`) selects by id with **no status filter**.
Once uploads exist, a `pending_review` or `rejected` resource is publicly readable by
anyone who knows its UUID — defeating the admin approve/reject workflow entirely.

**Fix:** filter to `status = 'approved'` in `getResourceById`, and allow `pending`/
`rejected` access only for the owning trainer or an admin.

### B4 — `uploadedAt` reads the wrong column 🟡

`formatResourceResponse` maps `uploadedAt: row.created_at` (`resourceController.ts:25`),
but the table has a distinct `uploaded_at` column (`db.ts:100`). The two are nearly
identical in practice, so this is a silent inaccuracy rather than an outage.

### B5 — Pricing mismatch between shared constants and seeded plans ✅ resolved

The conflicting plan-price constants and plan UI/API were removed. Material price is now
the only price: `resources.price_kes`, edited by admins and displayed as `Free` or
`KES <amount>`. Legacy `payment_plans` rows remain dormant and are not used by the app.

### B6 — Password rules disagree across three places ✅ resolved

The canonical rule is 8+ characters with uppercase, lowercase, and a number. No special
character is required. `shared/constants.ts` `VALIDATION.PASSWORD`, the signup modal
validation/strength meter, `server/src/passwordHelper.ts`, and `docs/API.md` now agree.

---

## Known Issues & Risks

| # | Severity | Issue | Location |
| --- | --- | --- | --- |
| 1 | High | ✅ Resolved: `requireTrainerAuth` verifies a signed Bearer token and maps it to a real trainer before calling `next()`. | `server/src/middleware/authMiddleware.ts` |
| 2 | High | ✅ Resolved: `requireAdmin` is implemented and applied to every `/api/admin` route. | `server/src/middleware/authMiddleware.ts` |
| 3 | Medium | ✅ Resolved: signed JWTs replace raw header auth, with expiry via `JWT_EXPIRES_IN`. Revocation is expiry-based; logout clears client storage. | `server/src/config/auth.ts`, `server/src/middleware/authMiddleware.ts` |
| 4 | Medium | ✅ Resolved: Vitest is installed in `server/`, `test` runs `vitest run`, and auth middleware/token tests pass. | `server/package.json`, `server/tests/` |
| 5 | Medium | ✅ Resolved: app auth/data requests use `src/lib/api.ts`; raw `fetch` remains only inside the API client and e2e mocks. | `src/lib/api.ts`, `src/features/**` |
| 6 | Medium | `resourceController.ts:14` types its row as `any`, violating the project's own no-`any` rule (and hiding B3/B4). | `server/src/controllers/resourceController.ts:14` |
| 7 | Low | ✅ Resolved: the flaky `forks` pool is now pinned to `threads` with one worker and no file parallelism in `vitest.config.mjs`. | `vitest.config.mjs` |
| 9 | Low | `docs/API.md` documents core auth/profile/resource/review/admin endpoints; payment and material-download endpoints are not yet fully documented. | `docs/API.md` |
| 10 | Low | The removed `IMPLEMENTATION_PLAN.md` / `docs/IMPLEMENTATION.md` (deleted in `d1b2480`) leaves no roadmap of record. This file now carries that role. | — |
| 11 | Low | `useTrainerSignup` is now a 5-line passthrough to `useAuth` — a vestigial indirection with no behaviour of its own. | `src/features/onboarding/hooks/useTrainerSignup.ts` |

---

## Priorities (Next Work)

Ordered by what unblocks the most user-facing value.

**P0 — Completed**
1. **B1/B2/B3** — boot, schema naming, and moderation-bypass blockers are fixed.
2. Upload + admin moderation — wired end to end with local file storage and server-side role checks.

**P1 — Monetisation ✅ completed**
3. Per-material pricing, one-time purchases, M-Pesa STK Push, callback, and access recovery are implemented.
4. Subscription UI/API/constants removed; legacy tables left dormant.
5. **B5** and **B6** resolved with single sources of truth.
6. Sandbox credentials and a reachable callback URL are still needed for live provider testing.

**P2 — Hardening — completed**
7. ✅ Signed JWT bearer tokens replace the raw `x-trainer-id` header; token state is stored in `cbet_auth_token`.
8. ✅ Added server Vitest config and auth tests; fixed the `server` test script.
9. ✅ Migrated app raw `fetch` call sites onto `src/lib/api.ts`. The remaining `any` row types are still future cleanup.
10. ✅ Frontend suite runs reliably with the pinned single-worker `threads` configuration.

**P3 — Polish**
11. Accessibility pass on the signup modal (ARIA labels, focus trap, keyboard nav) — flagged in `docs/DECISIONS.md` §6.
12. Drop the vestigial `useTrainerSignup` passthrough hook.
13. Revisit `docs/API.md` after monetisation endpoints land.

---

## Test Coverage

| Kind | Files | Tool | Status |
| --- | --- | --- | --- |
| Unit / integration | 5 | Vitest + jsdom | 22 passing with `--maxWorkers=1 --no-file-parallelism` |
| E2E (excluded from default run) | 3 | Vitest + live backend | `authFlow`, `downloadTracking`, `logoutFlow` |
| Backend | 0 | — | **None exist** |

---

## Conventions in Force

Preserved from the previous revision of this document.

### Workspace

```
gemini-app/
├── src/          → React + Vite frontend (npm)
├── server/       → Express + PostgreSQL backend (yarn)
├── shared/       → Types & constants shared by both sides
└── docs/         → Architecture, API, setup, status
```

Frontend and backend are independent packages with separate tooling. Develop them in parallel.

### Terminal layout

| Terminal | Directory | Command | Purpose |
| --- | --- | --- | --- |
| 1 | `server/` | `yarn dev` | Backend API on `:3000` (auto-restart) |
| 2 | root | `npm run dev` | Frontend on `:5173` (HMR) |

Before starting, ensure PostgreSQL is running and the database exists:
`psql -U postgres -c "CREATE DATABASE cbet_resource;"`

### TypeScript

- Strict mode is on — no `any`, no `@ts-ignore`, no `as` casts unless unavoidable.
- Shared types live in `shared/types.ts`; frontend imports via `@shared/types`, backend duplicates them in `server/src/types.ts` (no path alias on the server).
- Every feature has an `index.ts` barrel; consumers import from the barrel, never deep-import.

### Naming

| Thing | Convention | Example |
| --- | --- | --- |
| Components | PascalCase | `TrainerSignupModal.tsx` |
| Hooks | `use` prefix | `useAuth.ts` |
| CSS files | Match component name | `TrainerSignupModal.css` |
| Routes, controllers | camelCase | `trainerRoutes.ts` |
| DB columns | snake_case | `full_name` |
| API responses | camelCase | `fullName` |

### CSS

- **Tailwind CSS v4 is the standard for new UI**, especially the trainer portal and shared `src/components/ui` primitives.
- Brand tokens live in `src/tailwind.css` under `@theme` (`brand-50` … `brand-900`, `--font-sans`). Prefer `bg-brand-500`, `text-brand-600`, etc. over hardcoded hex values.
- Legacy landing/auth components keep their plain CSS files; do not rewrite them just for styling consistency.
- `src/index.css` still exposes CSS custom properties (`--accent-blue`, `--text-light`, …) for legacy styles. `--accent-blue` is the green brand colour `#0AA26D`.
- Breakpoints: 480px / 768px / 1024px (Tailwind defaults: `sm` 640, `md` 768, `lg` 1024, `xl` 1280).
- Use `cn()` from `src/lib/utils.ts` when composing conditional Tailwind classes.

### Testing

- Mock every external call — `vi.fn()` + global `fetch` mock; never hit a real server.
- Mock lazy components (`ResourceBrowser`, `SparklesCore`, any `React.lazy()` import) in tests that don't need them, to avoid Suspense `act()` warnings.
- E2E files end in `.e2e.test.tsx` and are excluded from the default vitest run — they need a live backend.
- If a test uses `vi.useFakeTimers()`, restore with `vi.useRealTimers()` in `afterEach`.

### Database changes

The project uses **inline SQL migrations** in `server/src/db.ts` (no Prisma/Drizzle).

1. Append a new `// Migration N:` block to `runMigrations()` in `db.ts`.
2. Always use `IF NOT EXISTS` / `IF EXISTS` so migrations are idempotent.
3. Never drop or destructively alter columns that may hold data.
4. Create indexes after new tables.

Seed scripts live in `server/src/seeds/` and run standalone via `yarn seed:resources`.
Check for existing data before inserting (idempotent seed).

### Git workflow

- Branch from `main` for each feature or fix.
- Commit message format: `scope: short description` (e.g. `auth: add password strength meter`).
- Before pushing: build + test both sides.
- Never commit `.env`, `dist/`, `node_modules/`, or secrets.
- Do not amend or force-push unless requested.

### Doc sync

Update the relevant doc whenever you change a component, route, API, or schema.

| Doc | Updates for |
| --- | --- |
| `GETTING_STARTED.md` | Prerequisites, env vars, setup steps, seed commands |
| `ARCHITECTURE.md` | Directory structure, routing, data flow, section order |
| `API.md` | New/removed endpoints, changed request/response shapes |
| `STATUS.md` | This file — implementation state, gaps, priorities |

---

## Verification Commands

```powershell
# Frontend type-check
npx tsc --noEmit

# Backend type-check
npx tsc --noEmit -p server/tsconfig.json

# Frontend build
npm run build

# Frontend tests
npm run test -- --maxWorkers=1 --no-file-parallelism --reporter=dot

# Lint
npx eslint . --no-warn-ignored

# Backend build
cd server; yarn build

# Backend dev server
cd server; yarn dev

# Seed sample resources
cd server; yarn seed:resources
```

---

## Related Docs

| Doc | What it covers |
| --- | --- |
| [Getting Started](GETTING_STARTED.md) | Full setup walkthrough |
| [API Reference](API.md) | Implemented endpoints, request/response shapes |
| [Architecture](ARCHITECTURE.md) | Frontend & backend design |
| [Decisions](DECISIONS.md) | Trainer onboarding refactor trade-offs & rationale |
