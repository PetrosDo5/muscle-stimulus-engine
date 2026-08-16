begin;

create extension if not exists pgcrypto with schema extensions;

create type public.measurement_unit as enum ('kg', 'lb');
create type public.experience_level as enum ('beginner', 'intermediate', 'advanced');
create type public.user_goal as enum ('build-muscle', 'balanced', 'weak-points');

create table public.model_versions (
  version text primary key,
  unit text not null check (unit = 'ECT'),
  full_direct_set_equivalent numeric(8, 3) not null check (full_direct_set_equivalent > 0),
  rules jsonb not null,
  source_sha256 text not null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.muscles (
  model_version text not null references public.model_versions(version) on delete restrict,
  id text not null,
  name_gr text not null,
  size_class text not null check (size_class in ('Large', 'Regional', 'Small')),
  base_set_equiv_3_days numeric(8, 3) not null check (base_set_equiv_3_days > 0),
  created_at timestamptz not null default now(),
  primary key (model_version, id)
);

create table public.weekly_targets (
  model_version text not null,
  muscle_id text not null,
  training_days smallint not null check (training_days between 1 and 6),
  target_ect numeric(8, 3) not null check (target_ect > 0),
  primary key (model_version, muscle_id, training_days),
  foreign key (model_version, muscle_id)
    references public.muscles(model_version, id)
    on delete cascade
);

create table public.muscle_session_guidelines (
  model_version text not null,
  muscle_id text not null,
  session_min_ect numeric(8, 3) not null check (session_min_ect >= 0),
  session_soft_cap_ect numeric(8, 3) not null check (session_soft_cap_ect > session_min_ect),
  primary key (model_version, muscle_id),
  foreign key (model_version, muscle_id)
    references public.muscles(model_version, id)
    on delete cascade
);

create table public.exercise_categories (
  model_version text not null references public.model_versions(version) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  primary key (model_version, name)
);

create table public.exercises (
  model_version text not null,
  id text not null,
  name text not null,
  category text not null,
  movement_pattern text not null,
  equipment text not null,
  confidence text not null check (confidence in ('Moderate', 'Low-Moderate', 'Low')),
  notes text not null default '',
  search_document tsvector generated always as (
    to_tsvector(
      'simple'::regconfig,
      coalesce(name, '') || ' ' ||
      coalesce(category, '') || ' ' ||
      coalesce(movement_pattern, '') || ' ' ||
      coalesce(equipment, '')
    )
  ) stored,
  created_at timestamptz not null default now(),
  primary key (model_version, id),
  foreign key (model_version, category)
    references public.exercise_categories(model_version, name)
    on delete restrict
);

create table public.exercise_muscle_coefficients (
  model_version text not null,
  exercise_id text not null,
  muscle_id text not null,
  ect_per_working_set numeric(8, 3) not null check (ect_per_working_set >= 0),
  primary key (model_version, exercise_id, muscle_id),
  foreign key (model_version, exercise_id)
    references public.exercises(model_version, id)
    on delete cascade,
  foreign key (model_version, muscle_id)
    references public.muscles(model_version, id)
    on delete cascade
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  goal public.user_goal not null default 'build-muscle',
  experience public.experience_level not null default 'beginner',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  training_days smallint not null default 3 check (training_days between 1 and 6),
  units public.measurement_unit not null default 'kg',
  language text not null default 'en' check (language in ('en', 'el')),
  dark_mode boolean not null default true,
  notifications_enabled boolean not null default false,
  active_model_version text not null default '0.1'
    references public.model_versions(version) on delete restrict,
  updated_at timestamptz not null default now()
);

create table public.workout_plans (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  days_per_week smallint not null check (days_per_week between 1 and 6),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plan_days (
  id uuid primary key default extensions.gen_random_uuid(),
  plan_id uuid not null references public.workout_plans(id) on delete cascade,
  day_index smallint not null check (day_index between 1 and 7),
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now(),
  unique (plan_id, day_index)
);

create table public.plan_day_exercises (
  id uuid primary key default extensions.gen_random_uuid(),
  plan_day_id uuid not null references public.plan_days(id) on delete cascade,
  model_version text not null,
  exercise_id text not null,
  sort_order smallint not null check (sort_order >= 0),
  prescribed_sets smallint check (prescribed_sets between 1 and 30),
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (plan_day_id, sort_order),
  foreign key (model_version, exercise_id)
    references public.exercises(model_version, id)
    on delete restrict
);

create table public.workouts (
  id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_day_id uuid references public.plan_days(id) on delete set null,
  model_version text not null references public.model_versions(version) on delete restrict,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (completed_at is null or completed_at >= started_at),
  unique (id, model_version)
);

create table public.workout_exercises (
  id uuid primary key default extensions.gen_random_uuid(),
  workout_id uuid not null,
  model_version text not null,
  exercise_id text not null,
  sort_order smallint not null check (sort_order >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (workout_id, sort_order),
  foreign key (workout_id, model_version)
    references public.workouts(id, model_version)
    on delete cascade,
  foreign key (model_version, exercise_id)
    references public.exercises(model_version, id)
    on delete restrict
);

create table public.sets (
  id uuid primary key default extensions.gen_random_uuid(),
  workout_exercise_id uuid not null references public.workout_exercises(id) on delete cascade,
  set_index smallint not null check (set_index >= 1),
  reps numeric(6, 2) check (reps >= 0),
  weight_kg numeric(8, 3) check (weight_kg >= 0),
  is_warmup boolean not null default false,
  is_completed boolean not null default true,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workout_exercise_id, set_index)
);

create table public.favorite_exercises (
  user_id uuid not null references public.profiles(id) on delete cascade,
  model_version text not null,
  exercise_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, model_version, exercise_id),
  foreign key (model_version, exercise_id)
    references public.exercises(model_version, id)
    on delete cascade
);

create index exercises_search_idx on public.exercises using gin (search_document);
create index exercises_category_idx on public.exercises (model_version, category);
create index coefficients_muscle_idx
  on public.exercise_muscle_coefficients (model_version, muscle_id);
create index workout_plans_user_idx on public.workout_plans (user_id, is_active);
create index plan_days_plan_idx on public.plan_days (plan_id, day_index);
create index plan_day_exercises_day_idx
  on public.plan_day_exercises (plan_day_id, sort_order);
create index workouts_user_started_idx
  on public.workouts (user_id, started_at desc);
create index workouts_user_completed_idx
  on public.workouts (user_id, completed_at desc)
  where completed_at is not null;
create index workout_exercises_workout_idx
  on public.workout_exercises (workout_id, sort_order);
create index sets_workout_exercise_idx
  on public.sets (workout_exercise_id, set_index);
create index sets_progress_idx
  on public.sets (workout_exercise_id, weight_kg desc)
  where is_completed and not is_warmup;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger settings_set_updated_at
before update on public.user_settings
for each row execute function public.set_updated_at();

create trigger plans_set_updated_at
before update on public.workout_plans
for each row execute function public.set_updated_at();

create trigger workouts_set_updated_at
before update on public.workouts
for each row execute function public.set_updated_at();

create trigger sets_set_updated_at
before update on public.sets
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', 'Athlete'));

  insert into public.user_settings (user_id)
  values (new.id);

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace view public.workout_muscle_contributions
with (security_invoker = true)
as
select
  w.user_id,
  w.id as workout_id,
  w.started_at,
  w.completed_at,
  w.model_version,
  we.id as workout_exercise_id,
  e.id as exercise_id,
  e.name as exercise_name,
  c.muscle_id,
  count(s.id)::integer as working_sets,
  c.ect_per_working_set,
  count(s.id) * c.ect_per_working_set as ect
from public.workouts w
join public.workout_exercises we
  on we.workout_id = w.id and we.model_version = w.model_version
join public.exercises e
  on e.model_version = we.model_version and e.id = we.exercise_id
join public.sets s
  on s.workout_exercise_id = we.id
join public.exercise_muscle_coefficients c
  on c.model_version = we.model_version and c.exercise_id = we.exercise_id
where s.is_completed
  and not s.is_warmup
  and w.completed_at is not null
group by
  w.user_id,
  w.id,
  w.started_at,
  w.completed_at,
  w.model_version,
  we.id,
  e.id,
  e.name,
  c.muscle_id,
  c.ect_per_working_set;

create or replace view public.workout_muscle_results
with (security_invoker = true)
as
select
  user_id,
  workout_id,
  started_at,
  completed_at,
  model_version,
  muscle_id,
  sum(working_sets)::integer as contributing_working_sets,
  sum(ect)::numeric(12, 3) as ect
from public.workout_muscle_contributions
group by
  user_id,
  workout_id,
  started_at,
  completed_at,
  model_version,
  muscle_id;

create or replace view public.progress_history
with (security_invoker = true)
as
select
  w.user_id,
  w.id as workout_id,
  w.started_at,
  w.completed_at,
  w.model_version,
  we.exercise_id,
  e.name as exercise_name,
  count(s.id)::integer as working_sets,
  sum(coalesce(s.weight_kg, 0) * coalesce(s.reps, 0))::numeric(14, 3) as volume_kg_reps,
  max(s.weight_kg) as max_weight_kg
from public.workouts w
join public.workout_exercises we
  on we.workout_id = w.id and we.model_version = w.model_version
join public.exercises e
  on e.model_version = we.model_version and e.id = we.exercise_id
join public.sets s
  on s.workout_exercise_id = we.id
where s.is_completed
  and not s.is_warmup
  and w.completed_at is not null
group by
  w.user_id,
  w.id,
  w.started_at,
  w.completed_at,
  w.model_version,
  we.exercise_id,
  e.name;

create or replace view public.personal_records
with (security_invoker = true)
as
select
  w.user_id,
  w.model_version,
  we.exercise_id,
  e.name as exercise_name,
  max(s.weight_kg) as max_weight_kg,
  max(s.reps) as max_reps,
  count(s.id)::integer as working_sets_logged
from public.workouts w
join public.workout_exercises we
  on we.workout_id = w.id and we.model_version = w.model_version
join public.exercises e
  on e.model_version = we.model_version and e.id = we.exercise_id
join public.sets s
  on s.workout_exercise_id = we.id
where s.is_completed
  and not s.is_warmup
  and w.completed_at is not null
group by w.user_id, w.model_version, we.exercise_id, e.name;

create or replace view public.weekly_muscle_progress
with (security_invoker = true)
as
select
  result.user_id,
  date_trunc('week', result.started_at)::date as week_start,
  result.model_version,
  result.muscle_id,
  sum(result.ect)::numeric(12, 3) as accumulated_ect,
  target.target_ect,
  sum(result.ect) / nullif(target.target_ect, 0) as completion_ratio,
  least(sum(result.ect) / nullif(target.target_ect, 0), 1.5) as display_ratio
from public.workout_muscle_results result
join public.user_settings settings
  on settings.user_id = result.user_id
join public.weekly_targets target
  on target.model_version = result.model_version
  and target.muscle_id = result.muscle_id
  and target.training_days = settings.training_days
group by
  result.user_id,
  date_trunc('week', result.started_at)::date,
  result.model_version,
  result.muscle_id,
  target.target_ect;

alter table public.model_versions enable row level security;
alter table public.muscles enable row level security;
alter table public.weekly_targets enable row level security;
alter table public.muscle_session_guidelines enable row level security;
alter table public.exercise_categories enable row level security;
alter table public.exercises enable row level security;
alter table public.exercise_muscle_coefficients enable row level security;
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.workout_plans enable row level security;
alter table public.plan_days enable row level security;
alter table public.plan_day_exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.sets enable row level security;
alter table public.favorite_exercises enable row level security;

create policy "Model versions are readable"
on public.model_versions for select
to anon, authenticated
using (true);

create policy "Muscles are readable"
on public.muscles for select
to anon, authenticated
using (true);

create policy "Weekly targets are readable"
on public.weekly_targets for select
to anon, authenticated
using (true);

create policy "Session guidelines are readable"
on public.muscle_session_guidelines for select
to anon, authenticated
using (true);

create policy "Exercise categories are readable"
on public.exercise_categories for select
to anon, authenticated
using (true);

create policy "Exercises are readable"
on public.exercises for select
to anon, authenticated
using (true);

create policy "Coefficients are readable"
on public.exercise_muscle_coefficients for select
to anon, authenticated
using (true);

create policy "Users manage own profile"
on public.profiles for all
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Users manage own settings"
on public.user_settings for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage own plans"
on public.workout_plans for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage days in own plans"
on public.plan_days for all
to authenticated
using (
  exists (
    select 1 from public.workout_plans p
    where p.id = plan_days.plan_id and p.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.workout_plans p
    where p.id = plan_days.plan_id and p.user_id = (select auth.uid())
  )
);

create policy "Users manage exercises in own plan days"
on public.plan_day_exercises for all
to authenticated
using (
  exists (
    select 1
    from public.plan_days d
    join public.workout_plans p on p.id = d.plan_id
    where d.id = plan_day_exercises.plan_day_id
      and p.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.plan_days d
    join public.workout_plans p on p.id = d.plan_id
    where d.id = plan_day_exercises.plan_day_id
      and p.user_id = (select auth.uid())
  )
);

create policy "Users manage own workouts"
on public.workouts for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage exercises in own workouts"
on public.workout_exercises for all
to authenticated
using (
  exists (
    select 1 from public.workouts w
    where w.id = workout_exercises.workout_id
      and w.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.workouts w
    where w.id = workout_exercises.workout_id
      and w.user_id = (select auth.uid())
  )
);

create policy "Users manage sets in own workouts"
on public.sets for all
to authenticated
using (
  exists (
    select 1
    from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id
    where we.id = sets.workout_exercise_id
      and w.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.workout_exercises we
    join public.workouts w on w.id = we.workout_id
    where we.id = sets.workout_exercise_id
      and w.user_id = (select auth.uid())
  )
);

create policy "Users manage own favorites"
on public.favorite_exercises for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant usage on schema public to anon, authenticated;
grant select on
  public.model_versions,
  public.muscles,
  public.weekly_targets,
  public.muscle_session_guidelines,
  public.exercise_categories,
  public.exercises,
  public.exercise_muscle_coefficients
to anon, authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.user_settings,
  public.workout_plans,
  public.plan_days,
  public.plan_day_exercises,
  public.workouts,
  public.workout_exercises,
  public.sets,
  public.favorite_exercises
to authenticated;

grant select on
  public.workout_muscle_contributions,
  public.workout_muscle_results,
  public.progress_history,
  public.personal_records,
  public.weekly_muscle_progress
to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('avatars', 'avatars', false, 5242880)
on conflict (id) do update
set public = excluded.public, file_size_limit = excluded.file_size_limit;

create policy "Users read own avatar objects"
on storage.objects for select
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users upload own avatar objects"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users update own avatar objects"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Users delete own avatar objects"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

commit;
