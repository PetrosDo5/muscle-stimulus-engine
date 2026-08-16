begin;

-- Authorization data lives outside the schemas exposed by the Data API.
-- Authenticated clients can execute only the boolean helper below; they cannot
-- inspect or modify the admin registry itself.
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

comment on table private.admin_users is
  'Server-managed registry of application administrators. Never expose this table through the Data API.';

comment on function private.is_admin() is
  'Returns whether the authenticated user is in the private admin registry.';

-- Existing self-access policies remain unchanged. These additional policies
-- grant administrators read-only access to all user-owned application data.
drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles"
on public.profiles for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all settings" on public.user_settings;
create policy "Admins read all settings"
on public.user_settings for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all plans" on public.workout_plans;
create policy "Admins read all plans"
on public.workout_plans for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all plan days" on public.plan_days;
create policy "Admins read all plan days"
on public.plan_days for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all plan exercises" on public.plan_day_exercises;
create policy "Admins read all plan exercises"
on public.plan_day_exercises for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all workouts" on public.workouts;
create policy "Admins read all workouts"
on public.workouts for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all workout exercises" on public.workout_exercises;
create policy "Admins read all workout exercises"
on public.workout_exercises for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all sets" on public.sets;
create policy "Admins read all sets"
on public.sets for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all favorites" on public.favorite_exercises;
create policy "Admins read all favorites"
on public.favorite_exercises for select
to authenticated
using ((select private.is_admin()));

drop policy if exists "Admins read all avatar objects" on storage.objects;
create policy "Admins read all avatar objects"
on storage.objects for select
to authenticated
using (
  bucket_id = 'avatars'
  and (select private.is_admin())
);

commit;
