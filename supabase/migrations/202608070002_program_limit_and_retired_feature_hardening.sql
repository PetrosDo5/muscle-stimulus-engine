begin;

-- Include the proposed program id in total-limit checks. This remains correct
-- whether an RLS WITH CHECK subquery can already see the proposed row or not.
create or replace function private.can_create_program(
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
  program_limit integer;
  program_count integer;
begin
  if private.is_admin() then
    return true;
  end if;
  if target_user_id is null or target_user_id <> auth.uid() then
    return false;
  end if;
  if not private.has_entitlement(target_user_id, 'max_programs') then
    return false;
  end if;

  program_limit := private.entitlement_limit(target_user_id, 'max_programs');
  if program_limit is null then
    return true;
  end if;

  select count(*)::integer
  into program_count
  from public.workout_plans programs
  where programs.user_id = target_user_id
    and programs.id <> requested_plan_id;

  return program_count < program_limit;
end;
$$;

revoke all on function private.can_create_program(uuid, uuid) from public;
grant execute on function private.can_create_program(uuid, uuid) to authenticated;

create or replace function private.enforce_program_total_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_create_program(new.user_id, new.id) then
    raise exception 'Training program limit reached for the current plan'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop policy if exists "Users create programs within limit" on public.workout_plans;
create policy "Users create programs within limit"
on public.workout_plans for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and private.can_create_program(user_id, id)
  and (not is_active or private.can_activate_program(user_id, id))
);

create or replace function public.create_workout_program(
  requested_name text,
  requested_days_per_week integer,
  requested_is_active boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid := auth.uid();
  normalized_name text := trim(requested_name);
  new_program_id uuid := extensions.gen_random_uuid();
begin
  if target_user_id is null then
    raise exception 'Authentication is required' using errcode = '42501';
  end if;
  if char_length(normalized_name) not between 1 and 120 then
    raise exception 'Program name must contain 1 to 120 characters';
  end if;
  if requested_days_per_week not between 1 and 6 then
    raise exception 'Training days must be between 1 and 6';
  end if;
  if not private.can_create_program(target_user_id, new_program_id) then
    raise exception 'Training program limit reached for the current plan'
      using errcode = '42501';
  end if;
  if requested_is_active and not private.can_activate_program(target_user_id, new_program_id) then
    raise exception 'Active program limit reached for the current plan'
      using errcode = '42501';
  end if;

  insert into public.workout_plans (
    id,
    user_id,
    name,
    days_per_week,
    is_active
  ) values (
    new_program_id,
    target_user_id,
    normalized_name,
    requested_days_per_week,
    requested_is_active
  );

  insert into public.plan_days (plan_id, day_index, name)
  select new_program_id, day_number, 'Day ' || day_number::text
  from generate_series(1, requested_days_per_week) as day_number;

  return new_program_id;
end;
$$;

revoke all on function public.create_workout_program(text, integer, boolean) from public;
grant execute on function public.create_workout_program(text, integer, boolean) to authenticated;

drop function if exists private.can_create_program(uuid);

-- Retired and unimplemented capabilities cannot be switched on accidentally
-- from the generic entitlement editor.
create or replace function private.prevent_unsupported_entitlement_enable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_enabled and new.feature_key in ('exercise_requests', 'ai_recommendations') then
    raise exception 'This feature is retired or not implemented and cannot be enabled'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists plan_entitlements_prevent_unsupported on public.plan_entitlements;
create trigger plan_entitlements_prevent_unsupported
before insert or update of is_enabled, feature_key on public.plan_entitlements
for each row execute function private.prevent_unsupported_entitlement_enable();

-- Keep historical request rows, but remove every active write/review entrypoint.
revoke insert on public.exercise_requests from authenticated;
revoke execute on function public.admin_list_exercise_requests() from authenticated;
revoke execute on function public.admin_review_exercise_request(uuid, text, text) from authenticated;

commit;
