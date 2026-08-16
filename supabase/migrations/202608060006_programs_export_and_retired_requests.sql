begin;

-- Exercise requests are retired from the product. Historical rows are kept for
-- auditability, but neither plan is allowed to create new rows.
with capability_state(plan_code, feature_key, is_enabled, limit_value, metadata) as (
  values
    ('free', 'exercise_requests', false, null::integer, '{"availability":"retired"}'::jsonb),
    ('premium', 'exercise_requests', false, null::integer, '{"availability":"retired"}'::jsonb),
    ('free', 'max_programs', true, 1, '{"availability":"live"}'::jsonb),
    ('premium', 'max_programs', true, null::integer, '{"availability":"live"}'::jsonb),
    ('free', 'multiple_programs', false, null::integer, '{"availability":"live","included_programs":1}'::jsonb),
    ('premium', 'multiple_programs', true, null::integer, '{"availability":"live"}'::jsonb),
    ('free', 'max_active_programs', true, 1, '{"availability":"live"}'::jsonb),
    ('premium', 'max_active_programs', true, null::integer, '{"availability":"live"}'::jsonb),
    ('free', 'data_export', false, null::integer, '{"availability":"live"}'::jsonb),
    ('premium', 'data_export', true, null::integer, '{"availability":"live","formats":["json","csv"]}'::jsonb)
)
insert into public.plan_entitlements (
  plan_id,
  feature_key,
  is_enabled,
  limit_value,
  metadata
)
select
  plans.id,
  state.feature_key,
  state.is_enabled,
  state.limit_value,
  state.metadata
from capability_state state
join public.plans plans on plans.code = state.plan_code
on conflict (plan_id, feature_key) do update
set
  is_enabled = excluded.is_enabled,
  limit_value = excluded.limit_value,
  metadata = excluded.metadata,
  updated_at = now();

update public.plans
set
  description = case code
    when 'free' then
      'Workout logging, selected exercises, current-week stimulus, and one training program.'
    when 'premium' then
      'All active exercises, complete history, multiple programs, measured trends, and data export.'
    else description
  end,
  updated_at = now()
where code in ('free', 'premium');

create or replace function private.can_create_program(
  target_user_id uuid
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
  where programs.user_id = target_user_id;

  return program_count < program_limit;
end;
$$;

revoke all on function private.can_create_program(uuid) from public;
grant execute on function private.can_create_program(uuid) to authenticated;

create or replace function private.enforce_program_total_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.can_create_program(new.user_id) then
    raise exception 'Training program limit reached for the current plan'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists workout_plans_enforce_total_limit on public.workout_plans;
create trigger workout_plans_enforce_total_limit
before insert on public.workout_plans
for each row execute function private.enforce_program_total_limit();

drop policy if exists "Users create programs within limit" on public.workout_plans;
create policy "Users create programs within limit"
on public.workout_plans for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and private.can_create_program(user_id)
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
  new_program_id uuid;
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
  if not private.can_create_program(target_user_id) then
    raise exception 'Training program limit reached for the current plan'
      using errcode = '42501';
  end if;
  if requested_is_active and not private.can_activate_program(target_user_id, extensions.gen_random_uuid()) then
    raise exception 'Active program limit reached for the current plan'
      using errcode = '42501';
  end if;

  insert into public.workout_plans (user_id, name, days_per_week, is_active)
  values (target_user_id, normalized_name, requested_days_per_week, requested_is_active)
  returning id into new_program_id;

  insert into public.plan_days (plan_id, day_index, name)
  select new_program_id, day_number, 'Day ' || day_number::text
  from generate_series(1, requested_days_per_week) as day_number;

  return new_program_id;
end;
$$;

revoke all on function public.create_workout_program(text, integer, boolean) from public;
grant execute on function public.create_workout_program(text, integer, boolean) to authenticated;

create or replace function public.admin_update_plan_entitlement(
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
  target_plan_id uuid;
  target_entitlement_id uuid;
  previous_data jsonb;
  next_data jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if requested_limit_value is not null and requested_limit_value < 0 then
    raise exception 'Entitlement limit cannot be negative';
  end if;

  select plans.id into target_plan_id
  from public.plans plans
  where plans.code = requested_plan_code;
  if target_plan_id is null then
    raise exception 'Plan not found';
  end if;

  select entitlements.id, to_jsonb(entitlements.*)
  into target_entitlement_id, previous_data
  from public.plan_entitlements entitlements
  where entitlements.plan_id = target_plan_id
    and entitlements.feature_key = requested_feature_key;
  if target_entitlement_id is null then
    raise exception 'Entitlement not found';
  end if;

  update public.plan_entitlements entitlements
  set
    is_enabled = requested_is_enabled,
    limit_value = requested_limit_value,
    metadata = jsonb_set(
      entitlements.metadata,
      '{availability}',
      to_jsonb(case when requested_is_enabled then 'live' else 'off' end),
      true
    ),
    updated_at = now()
  where entitlements.id = target_entitlement_id;

  select to_jsonb(entitlements.*) into next_data
  from public.plan_entitlements entitlements
  where entitlements.id = target_entitlement_id;

  insert into private.admin_audit_log (
    admin_user_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    auth.uid(),
    'update_entitlement',
    'plan_entitlement',
    requested_plan_code || ':' || requested_feature_key,
    previous_data,
    next_data
  );

  return next_data;
end;
$$;

revoke all on function public.admin_update_plan_entitlement(text, text, boolean, integer) from public;
grant execute on function public.admin_update_plan_entitlement(text, text, boolean, integer) to authenticated;

create or replace function public.admin_list_audit_log(
  requested_limit integer default 100
)
returns table (
  id bigint,
  admin_user_id uuid,
  admin_username text,
  action text,
  entity_type text,
  entity_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
  select
    audit.id,
    audit.admin_user_id,
    coalesce(profiles.username, 'admin')::text,
    audit.action,
    audit.entity_type,
    audit.entity_id,
    audit.before_data,
    audit.after_data,
    audit.created_at
  from private.admin_audit_log audit
  left join public.profiles profiles on profiles.id = audit.admin_user_id
  order by audit.created_at desc
  limit greatest(1, least(coalesce(requested_limit, 100), 500));
end;
$$;

revoke all on function public.admin_list_audit_log(integer) from public;
grant execute on function public.admin_list_audit_log(integer) to authenticated;

commit;
