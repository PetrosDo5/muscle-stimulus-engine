# Architecture

## Design goals

The application uses one shared React Native codebase and keeps the stimulus
engine independent from UI, network, and persistence. The source model is
versioned and immutable; user activity always records the model version used.

## Layers

### Presentation

Expo Router owns navigation and screen composition. Reusable native components
provide typography, cards, actions, progress displays, and muscle summaries.
Screens read state through narrow Zustand selectors.

### Domain

`src/domain/stimulus/calculate.ts` is a pure TypeScript module. It accepts a
workout and a model, ignores incomplete and warm-up sets, multiplies working-set
counts by supplied coefficients, and returns every exercise contribution.
Weight and repetitions are never read by the calculation.

The model registry parses bundled JSON through Zod at startup. Invalid or
cross-referencing data fails early instead of silently changing scores.

### Local data

Zustand persistence writes workouts, preferences, favorites, and onboarding
state to Async Storage under the active account owner. Switching accounts
clears the visible store before the next account is hydrated, preventing local
cross-account data leakage. Sensitive auth sessions do not use Async Storage;
they use Secure Store with chunking for platform item limits.

Editing a completed workout starts from a deep-cloned draft. Set, exercise, and
note mutations affect only that draft until the user saves. Cancel discards the
draft; save replaces the matching history item with the same client ID so
charts, records, and weekly totals recompute without creating a second session.
The workout `startedAt` timestamp is also user-editable through a local-time
calendar and clock picker. New empty workouts default to the current date and
time but require explicit confirmation before the first exercise can be added.
Backdated sessions are grouped on their selected calendar day and
recalculated in the corresponding training week.

### Cloud data

Supabase provides Auth, PostgreSQL, generated REST/GraphQL APIs, and Storage.
Registration creates a unique username, profile, and settings. User-owned rows
are protected by RLS. Completed workouts are uploaded through an idempotent
transactional function and are hydrated after login. Public model data is
read-only to client roles. Computed database views repeat the same transparent
formula for completed workouts and expose model version on every result.

### Access control

`src/features/access/access-control.ts` is the single client-side feature gate.
It reads a server-produced access snapshot and provides feature checks, nullable
limits, admin checks, exercise access, and history filtering. Components never
infer Premium from an email or a device boolean.

Client gates improve the experience but are not the security boundary. The
database keeps subscriptions and purchase-token-ready fields in the private
schema. RLS and trigger helpers independently enforce current-week history,
active exercise access, and program limits. Custom and starter-program
transactions repeat the total and active program checks before inserting days
or exercises. Admin mutations are exposed only through RPC functions that
repeat the private admin-role check and append an audit entry.

The bundled exercise model and ECT calculation remain unchanged. Exercise
`access_tier` and `is_active` control whether an existing catalog entry can be
added; they never alter its coefficients.

## Data flow

```mermaid
flowchart LR
  A["Versioned JSON model"] --> B["Zod registry"]
  B --> C["Pure ECT engine"]
  D["Account-owned local workout state"] --> C
  C --> E["Live workout signal"]
  C --> F["Weekly muscle dashboard"]
  D --> G["Supabase account sync"]
  A --> H["Seed generator"]
  H --> I["Normalized PostgreSQL model"]
  G --> J["RLS-protected workouts"]
  I --> K["Computed contribution views"]
  J --> K
  L["Private user subscription"] --> M["Server entitlements"]
  M --> D
  M --> G
  N["Private admin role"] --> O["Admin-only RPCs"]
```

## Model upgrades

Each dataset release is added as a new immutable asset and a new
`model_versions` row. Model 0.2 added 200 exercises to the original 120. Model
0.3 keeps all 320 IDs and coefficients unchanged and introduces a single main
category plus a practical subcategory for each exercise. Model 0.4 keeps that
taxonomy and all coefficients unchanged while adding a concise how-to
description to every exercise. Existing workouts keep their original
`model_version`; they never silently adopt new coefficients. The model migration
adds the new rows without deleting historical versions, while new workouts use
the active release.

## Synchronization boundary

Local changes remain instant. Profile, setting, and favorite mutations are
serialized before upload. A completed workout keeps its client ID and is sent
to `save_workout`, which replaces its child exercises and sets inside one
database transaction. The `(user_id, client_id)` constraint makes retries
idempotent and lets completed-workout edits update the same database row without
coupling the calculation engine to connectivity.
