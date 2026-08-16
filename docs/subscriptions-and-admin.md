# Plans, entitlements, and admin

## What is active now

Free includes workout logging, the weekly muscle dashboard, the current week's
history, the admin-curated Free exercise set, and one saved/active training
program. Premium unlocks all active exercises, complete history, recorded-load
progress, like-for-like weekly/monthly comparisons, 4/8/12-week working-set
trends, stimulus target-coverage analysis, multiple training programs, and
local JSON/CSV data export. The exact exercise counts come from live access
rows, not a marketing constant.

AI recommendations and real store billing remain unavailable. The subscription
screen labels them as unavailable and does not show a fake purchase action.
Exercise requests are retired: the route, user button, admin queue, and active
entitlement are removed. Historical request rows are retained only to avoid
destroying old data.

The server is the source of truth. The app calls `get_my_access()` after login.
Local feature gates are backed by RLS, entitlement helpers, and database
triggers. A Free user cannot bypass the one-program or exercise-access limits
by calling the generated API directly.

## Apply the migrations

For a linked hosted project:

```bash
pnpm dlx supabase link --project-ref YOUR_PROJECT_REF
pnpm dlx supabase db push
```

Apply every file in `supabase/migrations/` in filename order. The migrations
are non-destructive: workouts, programs, historical requests, and released
model versions are preserved.

For password recovery, add the production `/reset-password` URL and local
development URL to **Authentication → URL Configuration → Redirect URLs** in
Supabase. The app uses the current origin when creating the secure email link.

## One-time admin bootstrap

Open the Supabase SQL editor only after all migrations have been applied. In
the command below, replace `YOUR_ADMIN_EMAIL` with the exact email of the
account that should own the Admin Panel, then run it once:

```sql
insert into private.admin_users (user_id, note)
select id, 'Application owner bootstrap'
from auth.users
where lower(email) = lower('YOUR_ADMIN_EMAIL')
on conflict (user_id) do update
set note = excluded.note;
```

Log out and back in, or use **Refresh my access**. Admin access is stored in the
private schema; no frontend email check or service-role key is used.

## Admin operations

- **Users** assigns Free or Premium through `admin_assign_user_plan`.
- **Exercises** changes only live availability (`free`, `premium`, or
  inactive). It never alters coefficients.
- **Model drafts** creates or edits an admin-only proposal based on released
  model 0.4. Drafts include descriptions, taxonomy, equipment, confidence,
  notes, and all ECT coefficients. A draft cannot overwrite the released
  runtime model; publishing requires a reviewed, newly versioned model build.
- **Plans** enables/disables existing entitlements and edits numeric limits.
- **Audit log** shows before/after data for privileged mutations. Normal users
  cannot read or mutate the underlying private log.

## Training programs

`create_workout_program(...)` creates the program and all requested day rows in
one transaction. RLS limits every user to their own plans. Exercise inserts are
checked against the same active/Free/Premium catalog as workout logging.

Free has `max_programs = 1` and `max_active_programs = 1`. Premium uses `NULL`
for both limits, meaning unlimited. Downgrading never deletes a saved program;
database checks prevent creation or activation beyond the current entitlement.

## Data export

Premium export is generated on the user's device. JSON includes account
settings, plan metadata, favorites, programs, completed workouts, and a
non-empty draft workout. CSV contains one row per logged set and stores weight
canonically in kilograms. No export file is uploaded to a third party.

## Entitlement keys

The central keys include `full_exercise_library`, `workout_logging`,
`current_week_tracking`, `full_history`, `weekly_comparisons`,
`monthly_comparisons`, `advanced_charts`, `multiple_programs`,
`ai_recommendations`, `data_export`, `exercise_requests`, `progress_tracking`,
`muscle_balance`, `max_programs`, `max_active_programs`,
`history_weeks_visible`, and `max_workouts_per_week`.

`limit_value = NULL` means unlimited for an enabled entitlement. A disabled
entitlement is unavailable even when its limit is null. `exercise_requests`
stays disabled with `availability = retired`; `ai_recommendations` stays
disabled with roadmap metadata.

The calculation and interpretation rules for comparisons and trends live in
[Progress analytics methodology](progress-analytics.md).
