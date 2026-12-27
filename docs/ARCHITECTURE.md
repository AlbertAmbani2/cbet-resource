# Architecture

## Overview

Full-stack application with a React frontend and Express/PostgreSQL backend. Shared types between them live in `shared/`.

## Frontend

### Directory Structure

```
src/
├── components/ui/           # Design primitives (Button, Card, Badge, Avatar, …)
├── features/
│   ├── admin/               # AdminPage (review, approve/reject, pricing)
│   ├── auth/                # AuthProvider, AuthContext, SignInPage
│   ├── dashboard/           # Portal pages: Overview, Profile, Resources, Settings
│   ├── landing/             # LandingPage, Hero, HowItWorks, FAQ, TrainersHub, LandingSections
│   ├── leaderboard/         # LeaderboardPage
│   ├── onboarding/          # TrainerSignupModal, TrainerCTA, TrainerOnboarding
│   ├── payments/            # MaterialDownloadButton, MaterialPurchaseModal
│   ├── resources/           # ResourceBrowser, ResourceCard, ResourceReviewModal
│   ├── resourceDetail/      # ResourceDetailPage
│   ├── trainer/             # Public TrainerProfilePage
│   └── upload/              # ResourceUploadPage
├── layouts/                 # PublicLayout, TrainerLayout, Header, Footer
├── routes/                  # AppRoutes, RequireAuth, ScrollToTop
├── config/                  # App-level config (trainerOnboarding.ts)
├── App.tsx                  # BrowserRouter + AppRoutes only
└── main.tsx                 # Entry point
```

### Routing

Routes are defined in `src/routes/index.tsx` and consumed by `App.tsx`:

```tsx
<Router>
  <AppRoutes />
</Router>
```

`AppRoutes` wraps the app in `<AuthProvider>`. Two shells keep marketing and the trainer workspace separate:

| Area | Layout | Routes |
| --- | --- | --- |
| Public marketing + profiles | `PublicLayout` (Header, Footer, signup modal) | `/`, `/signin`, `/leaderboard`, `/trainer/:id`, `/resources/:id` |
| Trainer portal (auth required) | `TrainerLayout` (sidebar + topbar) | `/dashboard`, `/dashboard/resources`, `/dashboard/upload`, `/dashboard/profile`, `/dashboard/settings`, `/dashboard/admin` |

`RequireAuth` redirects unauthenticated visitors to `/signin?next=<path>`. Legacy `/upload` and `/admin` URLs redirect into the portal. The marketing header no longer renders trainer controls; signed-in visitors get a single **Dashboard** link.

The landing page renders through `PublicLayout`, which owns the fixed header, footer, and signup modal. `LandingPage` renders the section sequence:

1. `<Hero />` — full-viewport hero with particles, CTAs, stats
2. `<HowItWorks />` — learner/visitor flow (browse → download → review)
3. `<ResourceBrowser />` — department grid + resource listing
4. `<TrainersHub />` — trainer process steps + benefits + CTA
5. `<FAQ />` — accordion FAQ + stats grid

`<Header />` and `<Footer />` are supplied by `PublicLayout`, not by the landing page itself.

### Feature Pattern

Each feature follows the same convention:

- **Colocation** — components, hooks, styles, and tests live together
- **Barrel export** — `index.ts` exports the public API
- **No deep imports** — consumers import from `@/features/onboarding`, not `@/features/onboarding/hooks/useTrainerSignup`

### Key Libraries

- **Vite** — build tool
- **React Router v7** — client-side routing
- **Tailwind CSS v4** — primary styling system for new UI and the trainer portal (theme tokens in `src/tailwind.css`)
- **Plain CSS** — legacy landing/auth styles, kept where already established
- **Vitest** — test runner

## Backend (`server/`)

```
server/
├── src/
│   ├── server.ts            # Express entry point
│   ├── db.ts                # PostgreSQL pool & schema init
│   ├── routes/              # Express route handlers (trainer, resource, admin, …)
│   ├── controllers/         # Request handlers
│   ├── middleware/          # JWT bearer auth + admin role guard
│   ├── config/              # Upload limits, JWT signing, Google ID-token verify, M-Pesa Daraja helpers
│   └── seeds/               # Database seed scripts
└── .env                     # PORT, DATABASE_URL, FRONTEND_URL, JWT_*, GOOGLE_CLIENT_ID, MPESA_*
```

### API Pattern

- RESTful routes under `/api/`
- Auth via `Authorization: Bearer <jwt>`; the server verifies the token and reloads the trainer from the database on protected routes
- Unified auth: password signup returns a JWT immediately; Google sign-in verifies a GIS ID token
  server-side (`GOOGLE_CLIENT_ID`), then links or creates a Google account (`auth_provider = 'google'`,
  `password IS NULL`, short-lived `googleSignupToken` for department completion). No email verification
  step, mailer, or verification endpoints exist.
- Error responses follow `{ "error": "message" }`
- See [API.md](./API.md) for full reference

### Per-material payments

- `resources.price_kes` is the only price source; admins edit it, trainers upload with a
  default price of `0`, and learners see either `Free` or `KES <amount>`.
- Paid downloads are protected by `material_purchases`. A completed row grants permanent
  access matched by an httpOnly purchase cookie or the phone number entered at checkout.
- `POST /api/payments/mpesa/stk` starts Daraja STK Push; `POST /api/payments/mpesa/callback`
  records the result idempotently. Access is polled from the browser and recoverable by
  phone number.
- New uploads are stored in a private Supabase Storage bucket (`materials`) as object paths
  (`resources/<resource-id>/<file>`); `resources.file_url` stores that path. `GET /api/materials/:id/download`
  checks entitlement, increments `download_count`/`last_downloaded`, then issues a short-lived signed URL
  redirect. Legacy `/uploads/*` rows are supported only as a migration fallback; `server/uploads` is not
  the durable production store. The Supabase service role key is backend-only.
- Legacy subscription/payment-plan tables remain in the database for compatibility but
  have no active routes, UI, or shared constants.

## Data Flow

```
[React App] --HTTP--> [Express API] --SQL--> [PostgreSQL (Local)]
     ↕                        ↕
  VITE_API_URL           shared/ types
```

## Key Decisions

- **Feature colocation** over type-first organization — easier to find, move, and delete code
- **Auth separated from onboarding** — AuthProvider handles global auth state; onboarding owns signup flow
- **Barrel exports** over deep imports — cleaner public API per feature
- **Route-level code splitting** — planned after UI stabilization
- See [DECISIONS.md](./DECISIONS.md) for trade-off details
