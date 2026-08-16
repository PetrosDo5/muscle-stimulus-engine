begin;

-- Keep this migration safe for hosted projects that were created before the
-- earlier admin-read migration was applied.
create schema if not exists private;
revoke all on schema private from public;

create table if not exists private.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id) on delete set null,
  note text
);

alter table private.admin_users enable row level security;
revoke all on private.admin_users from public, anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from private.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

-- Subscription products and their server-owned capability map.
create table public.plans (
  id uuid primary key default extensions.gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plan_entitlements (
  id uuid primary key default extensions.gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete restrict,
  feature_key text not null check (feature_key ~ '^[a-z][a-z0-9_]{1,79}$'),
  is_enabled boolean not null default false,
  limit_value integer check (limit_value is null or limit_value >= 0),
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, feature_key)
);

create index plan_entitlements_plan_idx
  on public.plan_entitlements (plan_id, feature_key);

create trigger subscription_plans_set_updated_at
before update on public.plans
for each row execute function public.set_updated_at();

create trigger plan_entitlements_set_updated_at
before update on public.plan_entitlements
for each row execute function public.set_updated_at();

insert into public.plans (code, name, description)
values
  ('free', 'Free', 'Core workout logging and current-week muscle stimulus.'),
  ('premium', 'Premium', 'Full exercise library, history, programs, and advanced analysis.')
on conflict (code) do update
set
  name = excluded.name,
  description = excluded.description,
  is_active = true,
  updated_at = now();

with entitlement_seed(plan_code, feature_key, is_enabled, limit_value) as (
  values
    ('free', 'full_exercise_library', false, null::integer),
    ('free', 'workout_logging', true, null::integer),
    ('free', 'current_week_tracking', true, null::integer),
    ('free', 'full_history', false, null::integer),
    ('free', 'weekly_comparisons', false, null::integer),
    ('free', 'monthly_comparisons', false, null::integer),
    ('free', 'advanced_charts', false, null::integer),
    ('free', 'multiple_programs', false, null::integer),
    ('free', 'ai_recommendations', false, null::integer),
    ('free', 'data_export', false, null::integer),
    ('free', 'exercise_requests', true, null::integer),
    ('free', 'progress_tracking', false, null::integer),
    ('free', 'muscle_balance', false, null::integer),
    ('free', 'max_active_programs', true, 1),
    ('free', 'history_weeks_visible', true, 1),
    ('free', 'max_workouts_per_week', true, null::integer),
    ('premium', 'full_exercise_library', true, null::integer),
    ('premium', 'workout_logging', true, null::integer),
    ('premium', 'current_week_tracking', true, null::integer),
    ('premium', 'full_history', true, null::integer),
    ('premium', 'weekly_comparisons', true, null::integer),
    ('premium', 'monthly_comparisons', true, null::integer),
    ('premium', 'advanced_charts', true, null::integer),
    ('premium', 'multiple_programs', true, null::integer),
    ('premium', 'ai_recommendations', false, null::integer),
    ('premium', 'data_export', false, null::integer),
    ('premium', 'exercise_requests', true, null::integer),
    ('premium', 'progress_tracking', true, null::integer),
    ('premium', 'muscle_balance', true, null::integer),
    ('premium', 'max_active_programs', true, null::integer),
    ('premium', 'history_weeks_visible', true, null::integer),
    ('premium', 'max_workouts_per_week', true, null::integer)
)
insert into public.plan_entitlements (
  plan_id,
  feature_key,
  is_enabled,
  limit_value
)
select plans.id, seed.feature_key, seed.is_enabled, seed.limit_value
from entitlement_seed seed
join public.plans plans on plans.code = seed.plan_code
on conflict (plan_id, feature_key) do update
set
  is_enabled = excluded.is_enabled,
  limit_value = excluded.limit_value,
  updated_at = now();

-- Purchase tokens are intentionally kept outside the Data API schema.
create table private.user_subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete restrict,
  status text not null default 'active'
    check (status in ('active', 'trialing', 'past_due', 'canceled', 'expired')),
  source text not null default 'admin'
    check (source in ('system', 'admin', 'google_play')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  auto_renewing boolean not null default false,
  purchase_token text,
  last_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at is null or expires_at > starts_at)
);

create index user_subscriptions_plan_idx
  on private.user_subscriptions (plan_id, status);
create index user_subscriptions_expiry_idx
  on private.user_subscriptions (expires_at)
  where expires_at is not null;

alter table private.user_subscriptions enable row level security;
revoke all on private.user_subscriptions from public, anon, authenticated;

create trigger user_subscriptions_set_updated_at
before update on private.user_subscriptions
for each row execute function public.set_updated_at();

insert into private.user_subscriptions (user_id, plan_id, source)
select profiles.id, plans.id, 'system'
from public.profiles profiles
cross join public.plans plans
where plans.code = 'free'
on conflict (user_id) do nothing;

create table private.admin_audit_log (
  id bigint generated always as identity primary key,
  admin_user_id uuid not null references auth.users(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);

create index admin_audit_log_created_idx
  on private.admin_audit_log (created_at desc);
create index admin_audit_log_entity_idx
  on private.admin_audit_log (entity_type, entity_id);

alter table private.admin_audit_log enable row level security;
revoke all on private.admin_audit_log from public, anon, authenticated;

-- Existing coefficients and exercise content remain untouched. These columns
-- only define whether a catalog entry can be used by each plan.
alter table public.exercises
add column if not exists access_tier text not null default 'premium'
  check (access_tier in ('free', 'premium'));

alter table public.exercises
add column if not exists is_active boolean not null default true;

alter table public.exercises
add column if not exists updated_at timestamptz not null default now();

create index if not exists exercises_access_idx
  on public.exercises (model_version, is_active, access_tier);

drop trigger if exists exercises_set_updated_at on public.exercises;
create trigger exercises_set_updated_at
before update on public.exercises
for each row execute function public.set_updated_at();

-- A deliberately small, practical Free starter library. No exercise fields or
-- ECT coefficients are changed by this assignment.
update public.exercises
set access_tier = 'free'
where id in (
  'EX001', 'EX002', 'EX012', 'EX005', 'EX006', 'EX011',
  'EX020', 'EX021', 'EX023', 'EX028', 'EX030', 'EX032',
  'EX041', 'EX042', 'EX100',
  'EX045', 'EX047', 'EX050', 'EX051', 'EX038', 'EX039',
  'EX057', 'EX059', 'EX065', 'EX066', 'EX067', 'EX069',
  'EX077', 'EX079', 'EX083', 'EX085', 'EX090',
  'EX091', 'EX093', 'EX095', 'EX096', 'EX105',
  'EX101', 'EX102', 'EX275',
  'EX109', 'EX111', 'EX110',
  'EX113', 'EX115', 'EX117', 'EX118', 'EX315'
);

create table public.exercise_requests (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  equipment text not null default '' check (char_length(equipment) <= 160),
  video_url text check (
    video_url is null
    or (char_length(video_url) <= 1000 and video_url ~ '^https?://')
  ),
  user_notes text not null default '' check (char_length(user_notes) <= 2000),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'implemented')),
  admin_notes text not null default '' check (char_length(admin_notes) <= 4000),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index exercise_requests_user_idx
  on public.exercise_requests (user_id, created_at desc);
create index exercise_requests_status_idx
  on public.exercise_requests (status, created_at asc);

create trigger exercise_requests_set_updated_at
before update on public.exercise_requests
for each row execute function public.set_updated_at();

alter table public.user_settings
add column if not exists time_zone text not null default 'UTC'
  check (char_length(time_zone) between 1 and 80);

-- Private helpers are the authorization source used by both RLS and RPCs.
create or replace function private.current_plan_id(target_user_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select subscriptions.plan_id
      from private.user_subscriptions subscriptions
      join public.plans plans on plans.id = subscriptions.plan_id
      where subscriptions.user_id = target_user_id
        and subscriptions.status in ('active', 'trialing')
        and (subscriptions.expires_at is null or subscriptions.expires_at > now())
        and plans.is_active
      limit 1
    ),
    (select id from public.plans where code = 'free' and is_active limit 1)
  );
$$;

create or replace function private.current_plan_code(target_user_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select code
      from public.plans
      where id = private.current_plan_id(target_user_id)
    ),
    'free'
  );
$$;

create or replace function private.has_entitlement(
  target_user_id uuid,
  requested_feature text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when target_user_id is null then false
    when target_user_id <> (select auth.uid()) and not private.is_admin()
      then false
    else coalesce(
      (
        select entitlements.is_enabled
        from public.plan_entitlements entitlements
        where entitlements.plan_id = private.current_plan_id(target_user_id)
          and entitlements.feature_key = requested_feature
      ),
      false
    )
  end;
$$;

create or replace function private.entitlement_limit(
  target_user_id uuid,
  requested_feature text
)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when target_user_id is null then 0
    when target_user_id <> (select auth.uid()) and not private.is_admin()
      then 0
    else (
      select entitlements.limit_value
      from public.plan_entitlements entitlements
      where entitlements.plan_id = private.current_plan_id(target_user_id)
        and entitlements.feature_key = requested_feature
        and entitlements.is_enabled
    )
  end;
$$;

create or replace function private.user_week_start(
  target_user_id uuid,
  reference_time timestamptz default now()
)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select (
    date_trunc(
      'week',
      reference_time at time zone coalesce(
        (select time_zone from public.user_settings where user_id = target_user_id),
        'UTC'
      )
    ) at time zone coalesce(
      (select time_zone from public.user_settings where user_id = target_user_id),
      'UTC'
    )
  );
$$;

create or replace function private.can_view_workout(
  target_user_id uuid,
  workout_started_at timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when private.is_admin() then true
    when target_user_id is null or target_user_id <> (select auth.uid()) then false
    when private.has_entitlement(target_user_id, 'full_history') then true
    when private.has_entitlement(target_user_id, 'current_week_tracking') then
      workout_started_at >= private.user_week_start(target_user_id, now())
      and workout_started_at < private.user_week_start(
        target_user_id,
        now() + interval '7 days'
      )
    else false
  end;
$$;

create or replace function private.can_use_exercise(
  target_user_id uuid,
  requested_model_version text,
  requested_exercise_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when target_user_id is null then false
    when target_user_id <> (select auth.uid()) and not private.is_admin() then false
    else coalesce(
      (
        select exercises.is_active
          and (
            private.is_admin()
            or exercises.access_tier = 'free'
            or private.has_entitlement(target_user_id, 'full_exercise_library')
          )
        from public.exercises exercises
        where exercises.model_version = requested_model_version
          and exercises.id = requested_exercise_id
      ),
      false
    )
  end;
$$;

create or replace function private.can_activate_program(
  target_user_id uuid,
  requested_plan_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  active_limit integer;
  active_count integer;
begin
  if private.is_admin() then
    return true;
  end if;
  if target_user_id is null or target_user_id <> auth.uid() then
    return false;
  end if;
  if not private.has_entitlement(target_user_id, 'max_active_programs') then
    return false;
  end if;

  active_limit := private.entitlement_limit(target_user_id, 'max_active_programs');
  if active_limit is null then
    return true;
  end if;

  select count(*)::integer
  into active_count
  from public.workout_plans programs
  where programs.user_id = target_user_id
    and programs.is_active
    and programs.id <> requested_plan_id;

  return active_count < active_limit;
end;
$$;

revoke all on function private.current_plan_id(uuid) from public;
revoke all on function private.current_plan_code(uuid) from public;
revoke all on function private.has_entitlement(uuid, text) from public;
revoke all on function private.entitlement_limit(uuid, text) from public;
revoke all on function private.user_week_start(uuid, timestamptz) from public;
revoke all on function private.can_view_workout(uuid, timestamptz) from public;
revoke all on function private.can_use_exercise(uuid, text, text) from public;
revoke all on function private.can_activate_program(uuid, uuid) from public;

grant execute on function private.has_entitlement(uuid, text) to authenticated;
grant execute on function private.entitlement_limit(uuid, text) to authenticated;
grant execute on function private.can_view_workout(uuid, timestamptz) to authenticated;
grant execute on function private.can_use_exercise(uuid, text, text) to authenticated;
grant execute on function private.can_activate_program(uuid, uuid) to authenticated;

create or replace function private.enforce_exercise_access()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_use_exercise(auth.uid(), new.model_version, new.exercise_id) then
    raise exception 'Exercise is inactive or requires Premium'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists workout_exercises_enforce_access on public.workout_exercises;
create trigger workout_exercises_enforce_access
before insert or update of model_version, exercise_id on public.workout_exercises
for each row execute function private.enforce_exercise_access();

drop trigger if exists plan_exercises_enforce_access on public.plan_day_exercises;
create trigger plan_exercises_enforce_access
before insert or update of model_version, exercise_id on public.plan_day_exercises
for each row execute function private.enforce_exercise_access();

create or replace function private.enforce_active_program_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_active and not private.can_activate_program(new.user_id, new.id) then
    raise exception 'Active program limit reached for the current plan'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists workout_plans_enforce_active_limit on public.workout_plans;
create trigger workout_plans_enforce_active_limit
before insert or update of is_active, user_id on public.workout_plans
for each row execute function private.enforce_active_program_limit();

-- New accounts always receive the non-expiring Free plan. Neither role nor
-- plan is writable from profile metadata or from the client.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  free_plan_id uuid;
begin
  requested_username := coalesce(
    nullif(lower(trim(new.raw_user_meta_data ->> 'username')), ''),
    'athlete_' || left(replace(new.id::text, '-', ''), 12)
  );

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    requested_username,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      requested_username
    )
  );

  insert into public.user_settings (user_id)
  values (new.id);

  select id into free_plan_id
  from public.plans
  where code = 'free' and is_active
  limit 1;

  if free_plan_id is null then
    raise exception 'The Free plan is not configured';
  end if;

  insert into private.user_subscriptions (user_id, plan_id, source)
  values (new.id, free_plan_id, 'system');

  return new;
end;
$$;

-- Replace broad owner policies with operation-specific policies. This keeps
-- old data stored while making Premium history inaccessible to Free clients.
drop policy if exists "Users manage own workouts" on public.workouts;
create policy "Users read entitled workouts"
on public.workouts for select
to authenticated
using (
  user_id = (select auth.uid())
  and private.can_view_workout(user_id, started_at)
);

create policy "Users create entitled workouts"
on public.workouts for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and private.has_entitlement(user_id, 'workout_logging')
  and private.can_view_workout(user_id, started_at)
);

create policy "Users update entitled workouts"
on public.workouts for update
to authenticated
using (
  user_id = (select auth.uid())
  and private.can_view_workout(user_id, started_at)
)
with check (
  user_id = (select auth.uid())
  and private.has_entitlement(user_id, 'workout_logging')
  and private.can_view_workout(user_id, started_at)
);

create policy "Users delete entitled workouts"
on public.workouts for delete
to authenticated
using (
  user_id = (select auth.uid())
  and private.can_view_workout(user_id, started_at)
);

drop policy if exists "Users manage exercises in own workouts"
on public.workout_exercises;
create policy "Users read exercises in entitled workouts"
on public.workout_exercises for select
to authenticated
using (
  exists (
    select 1
    from public.workouts workouts
    where workouts.id = workout_exercises.workout_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

create policy "Users insert exercises in entitled workouts"
on public.workout_exercises for insert
to authenticated
with check (
  private.can_use_exercise((select auth.uid()), model_version, exercise_id)
  and exists (
    select 1
    from public.workouts workouts
    where workouts.id = workout_exercises.workout_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

create policy "Users update exercises in entitled workouts"
on public.workout_exercises for update
to authenticated
using (
  exists (
    select 1
    from public.workouts workouts
    where workouts.id = workout_exercises.workout_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
)
with check (
  private.can_use_exercise((select auth.uid()), model_version, exercise_id)
  and exists (
    select 1
    from public.workouts workouts
    where workouts.id = workout_exercises.workout_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

create policy "Users delete exercises in entitled workouts"
on public.workout_exercises for delete
to authenticated
using (
  exists (
    select 1
    from public.workouts workouts
    where workouts.id = workout_exercises.workout_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

drop policy if exists "Users manage sets in own workouts" on public.sets;
create policy "Users read sets in entitled workouts"
on public.sets for select
to authenticated
using (
  exists (
    select 1
    from public.workout_exercises workout_exercises
    join public.workouts workouts on workouts.id = workout_exercises.workout_id
    where workout_exercises.id = sets.workout_exercise_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

create policy "Users insert sets in entitled workouts"
on public.sets for insert
to authenticated
with check (
  exists (
    select 1
    from public.workout_exercises workout_exercises
    join public.workouts workouts on workouts.id = workout_exercises.workout_id
    where workout_exercises.id = sets.workout_exercise_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

create policy "Users update sets in entitled workouts"
on public.sets for update
to authenticated
using (
  exists (
    select 1
    from public.workout_exercises workout_exercises
    join public.workouts workouts on workouts.id = workout_exercises.workout_id
    where workout_exercises.id = sets.workout_exercise_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
)
with check (
  exists (
    select 1
    from public.workout_exercises workout_exercises
    join public.workouts workouts on workouts.id = workout_exercises.workout_id
    where workout_exercises.id = sets.workout_exercise_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

create policy "Users delete sets in entitled workouts"
on public.sets for delete
to authenticated
using (
  exists (
    select 1
    from public.workout_exercises workout_exercises
    join public.workouts workouts on workouts.id = workout_exercises.workout_id
    where workout_exercises.id = sets.workout_exercise_id
      and workouts.user_id = (select auth.uid())
      and private.can_view_workout(workouts.user_id, workouts.started_at)
  )
);

drop policy if exists "Users manage own plans" on public.workout_plans;
create policy "Users read own programs"
on public.workout_plans for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Users create programs within limit"
on public.workout_plans for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (not is_active or private.can_activate_program(user_id, id))
);

create policy "Users update own programs within limit"
on public.workout_plans for update
to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and (not is_active or private.can_activate_program(user_id, id))
);

create policy "Users delete own programs"
on public.workout_plans for delete
to authenticated
using (user_id = (select auth.uid()));

-- Requests can only be created/read by their owner. Reviews happen through an
-- admin-only RPC so users cannot forge statuses or admin notes.
alter table public.exercise_requests enable row level security;
create policy "Users read own exercise requests"
on public.exercise_requests for select
to authenticated
using (user_id = (select auth.uid()));

create policy "Users create pending exercise requests"
on public.exercise_requests for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and status = 'pending'
  and admin_notes = ''
  and reviewed_by is null
  and reviewed_at is null
  and private.has_entitlement(user_id, 'exercise_requests')
);

alter table public.plans enable row level security;
alter table public.plan_entitlements enable row level security;

create policy "Authenticated users read active plans"
on public.plans for select
to authenticated
using (is_active or private.is_admin());

create policy "Authenticated users read plan entitlements"
on public.plan_entitlements for select
to authenticated
using (true);

grant select on public.plans, public.plan_entitlements to authenticated;
grant select, insert on public.exercise_requests to authenticated;

create or replace function public.get_my_access()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'role', case when private.is_admin() then 'admin' else 'user' end,
    'plan', jsonb_build_object(
      'id', plans.id,
      'code', plans.code,
      'name', plans.name,
      'description', plans.description
    ),
    'entitlements', coalesce(
      (
        select jsonb_object_agg(
          entitlements.feature_key,
          jsonb_build_object(
            'enabled', entitlements.is_enabled,
            'limit', entitlements.limit_value,
            'metadata', entitlements.metadata
          )
        )
        from public.plan_entitlements entitlements
        where entitlements.plan_id = plans.id
      ),
      '{}'::jsonb
    )
  )
  from public.plans plans
  where plans.id = private.current_plan_id((select auth.uid()));
$$;

revoke all on function public.get_my_access() from public;
grant execute on function public.get_my_access() to authenticated;

create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'usersTotal', (select count(*) from public.profiles),
    'freeUsers', (
      select count(*) from public.profiles profiles
      where private.current_plan_code(profiles.id) = 'free'
    ),
    'premiumUsers', (
      select count(*) from public.profiles profiles
      where private.current_plan_code(profiles.id) = 'premium'
    ),
    'exercisesTotal', (select count(*) from public.exercises),
    'activeExercises', (select count(*) from public.exercises where is_active),
    'freeExercises', (
      select count(*) from public.exercises
      where is_active and access_tier = 'free'
    ),
    'premiumExercises', (
      select count(*) from public.exercises
      where is_active and access_tier = 'premium'
    ),
    'pendingRequests', (
      select count(*) from public.exercise_requests where status = 'pending'
    )
  ) into result;

  return result;
end;
$$;

create or replace function public.admin_list_users()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_data order by created_at desc), '[]'::jsonb)
  into result
  from (
    select profiles.created_at, jsonb_build_object(
      'id', profiles.id,
      'username', profiles.username,
      'displayName', profiles.display_name,
      'email', users.email,
      'planCode', private.current_plan_code(profiles.id),
      'createdAt', profiles.created_at
    ) as row_data
    from public.profiles profiles
    join auth.users users on users.id = profiles.id
  ) users_with_plan;

  return result;
end;
$$;

create or replace function public.admin_assign_user_plan(
  target_user_id uuid,
  requested_plan_code text,
  requested_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_plan public.plans%rowtype;
  previous_data jsonb;
  next_data jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = target_user_id) then
    raise exception 'User not found';
  end if;

  select * into requested_plan
  from public.plans
  where code = requested_plan_code and is_active;
  if requested_plan.id is null then
    raise exception 'Active plan not found';
  end if;
  if requested_expires_at is not null and requested_expires_at <= now() then
    raise exception 'Plan expiry must be in the future';
  end if;

  select to_jsonb(subscriptions.*) into previous_data
  from private.user_subscriptions subscriptions
  where subscriptions.user_id = target_user_id;

  insert into private.user_subscriptions (
    user_id,
    plan_id,
    status,
    source,
    starts_at,
    expires_at,
    auto_renewing,
    purchase_token,
    last_verified_at,
    updated_at
  )
  values (
    target_user_id,
    requested_plan.id,
    'active',
    'admin',
    now(),
    requested_expires_at,
    false,
    null,
    now(),
    now()
  )
  on conflict (user_id) do update
  set
    plan_id = excluded.plan_id,
    status = excluded.status,
    source = excluded.source,
    starts_at = excluded.starts_at,
    expires_at = excluded.expires_at,
    auto_renewing = excluded.auto_renewing,
    purchase_token = null,
    last_verified_at = excluded.last_verified_at,
    updated_at = now();

  select to_jsonb(subscriptions.*) into next_data
  from private.user_subscriptions subscriptions
  where subscriptions.user_id = target_user_id;

  insert into private.admin_audit_log (
    admin_user_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    auth.uid(), 'assign_plan', 'user_subscription', target_user_id::text,
    previous_data, next_data
  );

  return jsonb_build_object(
    'userId', target_user_id,
    'planCode', requested_plan.code,
    'expiresAt', requested_expires_at
  );
end;
$$;

create or replace function public.admin_update_exercise_access(
  requested_model_version text,
  requested_exercise_id text,
  requested_access_tier text,
  requested_is_active boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_data jsonb;
  next_data jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if requested_access_tier not in ('free', 'premium') then
    raise exception 'Invalid exercise access tier';
  end if;

  select to_jsonb(exercises.*) into previous_data
  from public.exercises exercises
  where exercises.model_version = requested_model_version
    and exercises.id = requested_exercise_id;
  if previous_data is null then
    raise exception 'Exercise not found';
  end if;

  update public.exercises
  set access_tier = requested_access_tier, is_active = requested_is_active
  where model_version = requested_model_version and id = requested_exercise_id;

  select to_jsonb(exercises.*) into next_data
  from public.exercises exercises
  where exercises.model_version = requested_model_version
    and exercises.id = requested_exercise_id;

  insert into private.admin_audit_log (
    admin_user_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    auth.uid(), 'update_exercise_access', 'exercise',
    requested_model_version || ':' || requested_exercise_id,
    previous_data, next_data
  );

  return jsonb_build_object(
    'modelVersion', requested_model_version,
    'exerciseId', requested_exercise_id,
    'accessTier', requested_access_tier,
    'isActive', requested_is_active
  );
end;
$$;

create or replace function public.admin_list_exercise_requests()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(row_data order by created_at desc), '[]'::jsonb)
  into result
  from (
    select requests.created_at, jsonb_build_object(
      'id', requests.id,
      'userId', requests.user_id,
      'username', profiles.username,
      'name', requests.name,
      'description', requests.description,
      'equipment', requests.equipment,
      'videoUrl', requests.video_url,
      'userNotes', requests.user_notes,
      'status', requests.status,
      'adminNotes', requests.admin_notes,
      'createdAt', requests.created_at,
      'updatedAt', requests.updated_at
    ) as row_data
    from public.exercise_requests requests
    join public.profiles profiles on profiles.id = requests.user_id
  ) request_rows;

  return result;
end;
$$;

create or replace function public.admin_review_exercise_request(
  requested_request_id uuid,
  requested_status text,
  requested_admin_notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_data jsonb;
  next_data jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if requested_status not in ('pending', 'approved', 'rejected', 'implemented') then
    raise exception 'Invalid request status';
  end if;
  if char_length(requested_admin_notes) > 4000 then
    raise exception 'Admin notes are too long';
  end if;

  select to_jsonb(requests.*) into previous_data
  from public.exercise_requests requests
  where requests.id = requested_request_id;
  if previous_data is null then
    raise exception 'Exercise request not found';
  end if;

  update public.exercise_requests
  set
    status = requested_status,
    admin_notes = requested_admin_notes,
    reviewed_by = case when requested_status = 'pending' then null else auth.uid() end,
    reviewed_at = case when requested_status = 'pending' then null else now() end
  where id = requested_request_id;

  select to_jsonb(requests.*) into next_data
  from public.exercise_requests requests
  where requests.id = requested_request_id;

  insert into private.admin_audit_log (
    admin_user_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    auth.uid(), 'review_exercise_request', 'exercise_request',
    requested_request_id::text, previous_data, next_data
  );

  return next_data;
end;
$$;

create or replace function public.admin_update_entitlement(
  requested_plan_code text,
  requested_feature_key text,
  requested_is_enabled boolean,
  requested_limit_value integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_plan_id uuid;
  entitlement_id uuid;
  previous_data jsonb;
  next_data jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if requested_feature_key !~ '^[a-z][a-z0-9_]{1,79}$' then
    raise exception 'Invalid feature key';
  end if;
  if requested_limit_value is not null and requested_limit_value < 0 then
    raise exception 'Feature limit cannot be negative';
  end if;

  select id into requested_plan_id from public.plans
  where code = requested_plan_code and is_active;
  if requested_plan_id is null then
    raise exception 'Active plan not found';
  end if;

  select to_jsonb(entitlements.*), entitlements.id
  into previous_data, entitlement_id
  from public.plan_entitlements entitlements
  where entitlements.plan_id = requested_plan_id
    and entitlements.feature_key = requested_feature_key;
  if entitlement_id is null then
    raise exception 'Entitlement not found';
  end if;

  update public.plan_entitlements
  set
    is_enabled = requested_is_enabled,
    limit_value = requested_limit_value
  where id = entitlement_id;

  select to_jsonb(entitlements.*) into next_data
  from public.plan_entitlements entitlements
  where entitlements.id = entitlement_id;

  insert into private.admin_audit_log (
    admin_user_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    auth.uid(), 'update_entitlement', 'plan_entitlement', entitlement_id::text,
    previous_data, next_data
  );

  return next_data;
end;
$$;

revoke all on function public.admin_dashboard() from public;
revoke all on function public.admin_list_users() from public;
revoke all on function public.admin_assign_user_plan(uuid, text, timestamptz) from public;
revoke all on function public.admin_update_exercise_access(text, text, text, boolean) from public;
revoke all on function public.admin_list_exercise_requests() from public;
revoke all on function public.admin_review_exercise_request(uuid, text, text) from public;
revoke all on function public.admin_update_entitlement(text, text, boolean, integer) from public;

grant execute on function public.admin_dashboard() to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_assign_user_plan(uuid, text, timestamptz) to authenticated;
grant execute on function public.admin_update_exercise_access(text, text, text, boolean) to authenticated;
grant execute on function public.admin_list_exercise_requests() to authenticated;
grant execute on function public.admin_review_exercise_request(uuid, text, text) to authenticated;
grant execute on function public.admin_update_entitlement(text, text, boolean, integer) to authenticated;

comment on table public.plans is
  'Stable subscription products. The free plan is the fallback for every account.';
comment on table public.plan_entitlements is
  'Central feature switches and nullable numeric limits. NULL means unlimited.';
comment on table private.user_subscriptions is
  'Server-owned subscription source of truth, ready for verified Google Play purchases.';
comment on table public.exercise_requests is
  'User suggestions only. Approval never creates an exercise or unknown coefficients.';

commit;
