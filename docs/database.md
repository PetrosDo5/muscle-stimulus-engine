# Database

## Model catalog

- `model_versions`
- `muscles`
- `weekly_targets`
- `muscle_session_guidelines`
- `exercise_categories`
- `exercises`
- `exercise_muscle_coefficients`

Model tables are normalized by `model_version`, client-readable, and immutable
to client roles. Full-text search indexes exercise name, category, pattern, and
equipment. Each exercise has one main `category` and one practical
`subcategory`; secondary muscles remain represented by ECT coefficients rather
than hybrid labels. The `description` column gives every exercise a concise
setup-and-movement explanation for its detail screen.

## User data

- `profiles` (including unique username), `user_settings`
- `workout_plans`, `plan_days`, `plan_day_exercises`
- `workouts`, `workout_exercises`, `sets`
- `favorite_exercises`

The Auth user is the identity source. Child policies verify ownership through
their parent. Model version participates in workout/exercise foreign keys so an
exercise can never be evaluated with a mismatched coefficient version.

`save_workout(jsonb)` uses the authenticated user ID, runs under RLS, and writes
the workout, exercises, and sets atomically. Its per-user client ID constraint
makes retries safe.

## Plans and permissions

- `plans`: stable `free` and `premium` products
- `plan_entitlements`: feature switches and nullable numeric limits
- `private.user_subscriptions`: current plan, status, source, expiry, renewal,
  purchase token, and verification timestamps
- `private.admin_users`: server-owned admin registry
- `private.admin_audit_log`: before/after records for important admin changes
- `private.exercise_model_drafts`: versioned admin proposals that cannot mutate
  a released model
- `exercise_requests`: retired historical suggestions; new inserts are disabled

`NULL` is the only unlimited numeric limit. Every existing and newly registered
account receives Free unless a valid active subscription says otherwise.
Purchase tokens never appear in the public Data API.

Exercise rows have one unambiguous `access_tier` (`free` or `premium`) and
`is_active`. The migration assigns a small starter catalog to Free without
changing exercise content or any coefficient.

Free workout reads are constrained to the current Monday-based week in the
user's saved IANA time zone. RLS applies the same parent-workout check to
workout exercises and sets. Old rows remain stored. A plan upgrade immediately
makes them queryable again.

The live program builder has separate total-program and active-program limits,
both enforced by RLS and database triggers. Free receives one saved/active
program; Premium limits are `NULL` (unlimited). Program creation uses one RPC
transaction to create the program and its day rows. Existing program rows are
never deleted on plan changes.

Admin model proposals live in the private schema and are accessible only
through role-checking RPCs. They capture complete exercise payloads and ECT
coefficients but never update a released `model_version`; a new immutable model
release is still required after review.

## Computed views

- `workout_muscle_contributions`: exercise-by-exercise explanation
- `workout_muscle_results`: per-workout muscle ECT
- `weekly_muscle_progress`: target-aware weekly completion
- `progress_history`: set count, load volume, and max load per exercise/session
- `personal_records`: per-exercise load and repetition records

Views use `security_invoker = true`, inherit underlying RLS, exclude warm-ups
and incomplete sets, and expose `model_version`.

## Storage

The private `avatars` bucket limits objects to 5 MB. Policies require the first
path segment to equal the authenticated user ID for reads and mutations.

## Apply locally

```bash
pnpm db:seed:sql
pnpm dlx supabase start
pnpm dlx supabase db reset
```

The schema is in `supabase/migrations/`; the dataset is generated into
`supabase/seed.sql`.
