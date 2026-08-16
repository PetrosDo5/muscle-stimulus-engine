begin;

create table private.exercise_model_drafts (
  id uuid primary key default extensions.gen_random_uuid(),
  base_model_version text not null references public.model_versions(version) on delete restrict,
  exercise_id text,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  status text not null default 'draft'
    check (status in ('draft', 'review_ready', 'approved', 'rejected')),
  review_notes text not null default '' check (char_length(review_notes) <= 4000),
  created_by uuid not null references auth.users(id) on delete restrict,
  updated_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index exercise_model_drafts_status_idx
  on private.exercise_model_drafts (status, updated_at desc);
create index exercise_model_drafts_exercise_idx
  on private.exercise_model_drafts (base_model_version, exercise_id, updated_at desc);

alter table private.exercise_model_drafts enable row level security;
revoke all on private.exercise_model_drafts from public, anon, authenticated;

create trigger exercise_model_drafts_set_updated_at
before update on private.exercise_model_drafts
for each row execute function public.set_updated_at();

create or replace function public.admin_save_exercise_model_draft(
  requested_draft_id uuid,
  requested_base_model_version text,
  requested_exercise_id text,
  requested_payload jsonb,
  requested_status text default 'draft'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_id uuid;
  previous_data jsonb;
  coefficient record;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if requested_status not in ('draft', 'review_ready') then
    raise exception 'Draft status must be draft or review_ready';
  end if;
  if not exists (
    select 1 from public.model_versions versions
    where versions.version = requested_base_model_version
  ) then
    raise exception 'Base model version not found';
  end if;
  if requested_exercise_id is not null and not exists (
    select 1 from public.exercises exercises
    where exercises.model_version = requested_base_model_version
      and exercises.id = requested_exercise_id
  ) then
    raise exception 'Base exercise not found';
  end if;
  if requested_payload is null or jsonb_typeof(requested_payload) <> 'object' then
    raise exception 'Draft payload must be an object';
  end if;
  if char_length(trim(coalesce(requested_payload ->> 'name', ''))) not between 2 and 120 then
    raise exception 'Exercise name must contain 2 to 120 characters';
  end if;
  if char_length(trim(coalesce(requested_payload ->> 'category', ''))) not between 2 and 80 then
    raise exception 'Exercise category is required';
  end if;
  if char_length(trim(coalesce(requested_payload ->> 'subcategory', ''))) not between 2 and 80 then
    raise exception 'Exercise subcategory is required';
  end if;
  if char_length(trim(coalesce(requested_payload ->> 'description', ''))) < 10 then
    raise exception 'Exercise description must contain at least 10 characters';
  end if;
  if jsonb_typeof(requested_payload -> 'ect_per_working_set') <> 'object' then
    raise exception 'ECT coefficients must be an object';
  end if;

  for coefficient in
    select key, value
    from jsonb_each(requested_payload -> 'ect_per_working_set')
  loop
    if not exists (
      select 1 from public.muscles muscles
      where muscles.model_version = requested_base_model_version
        and muscles.id = coefficient.key
    ) then
      raise exception 'Unknown muscle coefficient: %', coefficient.key;
    end if;
    if jsonb_typeof(coefficient.value) <> 'number'
      or (coefficient.value #>> '{}')::numeric < 0
      or (coefficient.value #>> '{}')::numeric > 1
    then
      raise exception 'ECT coefficient for % must be between 0 and 1', coefficient.key;
    end if;
  end loop;

  if not exists (
    select 1
    from jsonb_each(requested_payload -> 'ect_per_working_set') values_row
    where (values_row.value #>> '{}')::numeric > 0
  ) then
    raise exception 'At least one ECT coefficient must be positive';
  end if;

  if requested_draft_id is null then
    insert into private.exercise_model_drafts (
      base_model_version,
      exercise_id,
      payload,
      status,
      created_by,
      updated_by
    ) values (
      requested_base_model_version,
      requested_exercise_id,
      requested_payload,
      requested_status,
      auth.uid(),
      auth.uid()
    ) returning id into target_id;
  else
    select to_jsonb(drafts.*) into previous_data
    from private.exercise_model_drafts drafts
    where drafts.id = requested_draft_id;
    if previous_data is null then
      raise exception 'Exercise model draft not found';
    end if;

    update private.exercise_model_drafts drafts
    set
      base_model_version = requested_base_model_version,
      exercise_id = requested_exercise_id,
      payload = requested_payload,
      status = requested_status,
      updated_by = auth.uid(),
      updated_at = now()
    where drafts.id = requested_draft_id
    returning id into target_id;
  end if;

  insert into private.admin_audit_log (
    admin_user_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    auth.uid(),
    case when requested_draft_id is null then 'create_model_draft' else 'update_model_draft' end,
    'exercise_model_draft',
    target_id::text,
    previous_data,
    (
      select to_jsonb(drafts.*)
      from private.exercise_model_drafts drafts
      where drafts.id = target_id
    )
  );

  return target_id;
end;
$$;

create or replace function public.admin_list_exercise_model_drafts()
returns table (
  id uuid,
  base_model_version text,
  exercise_id text,
  payload jsonb,
  status text,
  review_notes text,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz,
  updated_at timestamptz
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
    drafts.id,
    drafts.base_model_version,
    drafts.exercise_id,
    drafts.payload,
    drafts.status,
    drafts.review_notes,
    drafts.created_by,
    drafts.updated_by,
    drafts.created_at,
    drafts.updated_at
  from private.exercise_model_drafts drafts
  order by
    case drafts.status when 'review_ready' then 0 when 'draft' then 1 else 2 end,
    drafts.updated_at desc;
end;
$$;

create or replace function public.admin_delete_exercise_model_draft(
  requested_draft_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_data jsonb;
begin
  if not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select to_jsonb(drafts.*) into previous_data
  from private.exercise_model_drafts drafts
  where drafts.id = requested_draft_id;
  if previous_data is null then
    raise exception 'Exercise model draft not found';
  end if;

  delete from private.exercise_model_drafts drafts
  where drafts.id = requested_draft_id;

  insert into private.admin_audit_log (
    admin_user_id, action, entity_type, entity_id, before_data, after_data
  ) values (
    auth.uid(),
    'delete_model_draft',
    'exercise_model_draft',
    requested_draft_id::text,
    previous_data,
    null
  );
end;
$$;

revoke all on function public.admin_save_exercise_model_draft(uuid, text, text, jsonb, text) from public;
revoke all on function public.admin_list_exercise_model_drafts() from public;
revoke all on function public.admin_delete_exercise_model_draft(uuid) from public;
grant execute on function public.admin_save_exercise_model_draft(uuid, text, text, jsonb, text) to authenticated;
grant execute on function public.admin_list_exercise_model_drafts() to authenticated;
grant execute on function public.admin_delete_exercise_model_draft(uuid) to authenticated;

comment on table private.exercise_model_drafts is
  'Admin-only proposals. They never mutate a released model; publishing requires a new reviewed model version.';

commit;
