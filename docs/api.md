# API

Supabase generates REST and GraphQL APIs from the PostgreSQL schema. Client
requests use the user's JWT, so row-level security remains the authorization
boundary.

## Model read endpoints

Available to anonymous and authenticated clients:

- `model_versions`
- `muscles`
- `weekly_targets`
- `muscle_session_guidelines`
- `exercise_categories`
- `exercises`
- `exercise_muscle_coefficients`

Exercise content remains readable so Free clients can show Premium entries as
locked. `access_tier` and `is_active` determine whether an entry can actually
be added. Workout and program writes are rejected server-side when an exercise
is inactive or outside the caller's entitlement.

Example:

```ts
const { data, error } = await supabase
  .from("exercises")
  .select(
    "id,name,category,subcategory,description,equipment,confidence,exercise_muscle_coefficients(*)",
  )
  .eq("model_version", "0.4")
  .textSearch("search_document", "bench");
```

## Authenticated resources

Authenticated users can read and mutate only their own:

- profile and settings
- plans, plan days, and plan exercises
- workouts, workout exercises, and sets
- favorites

`create_workout_program(...)` creates a named 1–6 day program and its day rows
atomically after checking both total-program and active-program limits.
`create_workout_program_from_template(...)` creates the complete starter
program—named days, ordered exercises, prescribed sets, and notes—in one
transaction. It validates the model version, rejects duplicate or inaccessible
exercises, and rolls back the entire program if any row fails.
Plan-day exercise writes use the same active exercise and plan checks as
workout logging.

The client calls `save_workout` to sync a complete workout in one transaction.
Calling it again with the same authenticated user and client workout ID updates
that workout and replaces its exercise/set children, which supports later edits
without duplicates. Store weight canonically in kilograms and retain the
workout model version. The client-selected workout date and time is stored in
`started_at`; `completed_at` remains the timestamp when the session was saved as
complete.

Free users can select only workouts in their current Monday-based week. The
same RLS rule protects child workout exercises and sets, so calling the REST API
directly cannot reveal older data. Premium users and admins receive full
history.

## Access and admin RPCs

- `get_my_access()`: authenticated role, active plan, entitlements, and limits
- `admin_dashboard()`: real user and exercise counts
- `admin_list_users()` and `admin_assign_user_plan(...)`
- `admin_update_exercise_access(...)`
- `admin_update_plan_entitlement(...)`
- `admin_list_audit_log(...)`
- `admin_list_exercise_model_drafts()`,
  `admin_save_exercise_model_draft(...)`, and
  `admin_delete_exercise_model_draft(...)`

Every admin RPC performs the private role check inside PostgreSQL. Calling one
as a regular user returns an authorization error even if the frontend route is
entered manually. Service-role credentials are never used by the client.

The former exercise-request table is retained for old data, but both plans
have the entitlement disabled and the current client exposes no request route
or mutation.

JSON/CSV export does not require an API endpoint. The authenticated client
builds the file from data already authorized and loaded for that user.

## Computed reads

```ts
const { data } = await supabase
  .from("weekly_muscle_progress")
  .select("*")
  .gte("week_start", mondayIsoDate);
```

`workout_muscle_contributions` is the explanation source for a muscle score.
`weekly_muscle_progress` returns the unbounded completion ratio and a display
ratio capped at 1.5.

## Errors

Treat PostgREST `401/403` as an authentication/authorization boundary, `409` as
an idempotency or ordering conflict, and validation/check-constraint failures
as client input errors. Do not retry non-transient `4xx` responses.
