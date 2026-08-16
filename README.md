# Muscle Stimulus Engine

A cross-platform Expo application for understanding how a full training week
stimulates every muscle group. It is designed for ordinary gym users training
for hypertrophy—not powerlifting, readiness scoring, or wearable analytics.

## What is implemented

- Expo SDK 57, React Native, TypeScript, Expo Router, iOS, Android, web, and
  tablet-responsive layouts
- Onboarding for goal, experience, and training days per week
- Searchable 320-exercise library with a practical how-to description for every
  movement, seven main categories, 24 subcategories, favorites, and confidence
- Live workout logger with working sets, warm-ups, reps, weight, and notes
- Complete workout history with safe draft editing, exercise/set changes, and
  in-place cloud updates without duplicate sessions
- Mandatory date-and-time confirmation before exercise logging, plus
  calendar-based workout history and user-selected workout date and time,
  defaulting to today and the current local time
- Immediate ECT calculation with transparent per-exercise contributions
- Weekly 22-region muscle dashboard with frequency-specific targets
- Session soft-cap warnings that do not remove or discount ECT
- Recorded-load PRs, like-for-like weekly/monthly comparisons, 4/8/12-week
  working-set trends, and stimulus target-coverage analysis
- Required Supabase Auth with register, login, logout, unique usernames, and a
  secure email-based forgot/reset-password flow
- Per-account local cache plus cloud-synced workouts, settings, and favorites
- Server-owned Free/Premium plans, central entitlements, locked-feature UI, and
  current-week history enforcement
- Saved training-program builder with editable days, exercises, prescribed
  sets, notes, and database-enforced Free/Premium limits
- Frequency-aware 1–6 day starter programs built from accessible, common
  exercises, with date-first workout preview and explicit confirmation before
  the planned session replaces or adds anything
- Premium local data export as a complete JSON snapshot or workout-set CSV
- Secure admin-only dashboard for user plan assignment, exercise access and
  activation, editable entitlements, model-change drafts, real statistics, and
  an immutable privileged-action audit log
- Normalized PostgreSQL schema, indexes, RLS, Storage policies, computed views,
  idempotent model seed, and versioned coefficients
- Unit, component, model, and database-contract validation

## Source model

The active immutable runtime model is `assets/data/model-v0.4.json` (SHA-256
`266f1bc659db5cfc9ddb76df629244323b52c5b972ba281a1ed4919193c1df3f`).
It keeps all 320 v0.3 exercises, taxonomy values, and ECT coefficients unchanged
while adding a concise setup-and-movement description to every exercise.
Session guidance is stored separately in
`assets/data/session-guidelines-v0.4.json`.

The original workbook and Codex brief are retained under `reference/`, together
with the v0.2 calibration methodology, research anchors, v0.3 taxonomy
specification, and v0.4 description specification. Exercise additions live in
`scripts/model-v0.2-additions.mjs`; taxonomy and description rules live in the
corresponding versioned scripts. Generated JSON and SQL are not hand-maintained.

### ECT calculation

```text
muscle ECT = completed non-warm-up working sets
             × exercise coefficient for that muscle

weekly completion = accumulated muscle ECT
                    ÷ target ECT for planned training days
```

Weight and repetitions are progress data only. They do not alter ECT.

## Requirements

- Node.js 22 or later
- pnpm 10 or later
- Expo Go, an iOS/Android simulator, or a web browser
- A Supabase project, or Docker and the Supabase CLI for a local backend

## Install and run

```bash
pnpm install
cp .env.example .env
pnpm start
```

Use `pnpm ios`, `pnpm android`, or `pnpm web` for a specific target. Supabase
variables are required because authentication is the application entry gate.

Fill these public client variables:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Never put a Supabase service-role key in a mobile environment file.

## Quality checks

```bash
pnpm build:model
pnpm validate:model
pnpm db:seed:sql
pnpm validate:db
pnpm typecheck
pnpm lint
pnpm test
pnpm dlx expo-doctor@latest
```

## Supabase

The database lives in `supabase/`.

```bash
pnpm dlx supabase start
pnpm dlx supabase db reset
pnpm dlx supabase gen types typescript --local > src/services/supabase/database.types.ts
```

`db reset` applies the migration and then the generated, idempotent
`supabase/seed.sql`. For a hosted project:

```bash
pnpm dlx supabase link --project-ref YOUR_PROJECT_REF
pnpm dlx supabase db push
```

Authentication is supplied by Supabase Auth. The migration automatically
creates a unique username plus profile/settings rows, enables RLS on every
user-owned table, saves complete workouts transactionally, and restricts
private avatar storage to the user's own folder.

Every account receives the Free plan by default. Apply all migrations before
using the subscription or admin screens. Admin access is not based on a
frontend email check; follow the one-time bootstrap in
[Plans, entitlements, and admin](docs/subscriptions-and-admin.md).

## Project structure

```text
assets/data/                 Versioned source model and session guidance
reference/                   Supplied source workbook and product brief
scripts/                     Model, seed, and database validators
src/app/                     Expo Router screens
src/components/              Reusable native UI
src/domain/model/            Typed model registry and validation
src/domain/stimulus/         Pure calculation and warning rules
src/features/access/         Central plan, entitlement, and exercise gates
src/services/supabase/       Optional backend client and secure auth storage
src/state/                   Offline-first application state
supabase/migrations/         PostgreSQL schema, RLS, indexes, views, Storage
supabase/seed.sql            Generated model seed
```

See [Architecture](docs/architecture.md), [Database](docs/database.md), and
[API](docs/api.md) for implementation details. Subscription and admin setup is
documented in
[Plans, entitlements, and admin](docs/subscriptions-and-admin.md).

## Model limitations

ECT coefficients are research-informed estimated training contribution scores,
not experimentally validated exact physiological percentages or medical
recommendations. The current model intentionally excludes HR, HRV, recovery, fatigue,
readiness, velocity, RPE, RIR, and failure modelling.
