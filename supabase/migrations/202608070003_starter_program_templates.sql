begin;

-- Create a complete starter program atomically. The client previews the exact
-- days first, while this function re-checks ownership, plan limits, exercise
-- access, and every input before writing anything.
create or replace function public.create_workout_program_from_template(
  requested_name text,
  requested_model_version text,
  requested_days jsonb,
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
  new_day_id uuid;
  day_item record;
  exercise_item record;
  day_name text;
  exercise_id text;
  exercise_notes text;
  prescribed_sets integer;
  seen_exercises text[];
begin
  if target_user_id is null then
    raise exception 'Authentication is required' using errcode = '42501';
  end if;
  if char_length(normalized_name) not between 1 and 120 then
    raise exception 'Program name must contain 1 to 120 characters';
  end if;
  if not exists (
    select 1
    from public.model_versions versions
    where versions.version = requested_model_version
  ) then
    raise exception 'Unknown stimulus model version';
  end if;
  if jsonb_typeof(requested_days) <> 'array'
    or jsonb_array_length(requested_days) not between 1 and 6 then
    raise exception 'Starter program must contain 1 to 6 training days';
  end if;
  if not private.can_create_program(target_user_id, new_program_id) then
    raise exception 'Training program limit reached for the current plan'
      using errcode = '42501';
  end if;
  if requested_is_active
    and not private.can_activate_program(target_user_id, new_program_id) then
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
    jsonb_array_length(requested_days),
    requested_is_active
  );

  for day_item in
    select day_value.value, day_value.ordinality
    from jsonb_array_elements(requested_days)
      with ordinality as day_value(value, ordinality)
  loop
    day_name := trim(coalesce(day_item.value ->> 'name', ''));
    if char_length(day_name) not between 1 and 120 then
      raise exception 'Each training day needs a name of 1 to 120 characters';
    end if;
    if jsonb_typeof(day_item.value -> 'exercises') <> 'array'
      or jsonb_array_length(day_item.value -> 'exercises') not between 1 and 12 then
      raise exception 'Each training day must contain 1 to 12 exercises';
    end if;

    new_day_id := extensions.gen_random_uuid();
    insert into public.plan_days (id, plan_id, day_index, name)
    values (
      new_day_id,
      new_program_id,
      day_item.ordinality::integer,
      day_name
    );

    seen_exercises := array[]::text[];
    for exercise_item in
      select exercise_value.value, exercise_value.ordinality
      from jsonb_array_elements(day_item.value -> 'exercises')
        with ordinality as exercise_value(value, ordinality)
    loop
      exercise_id := trim(coalesce(exercise_item.value ->> 'exerciseId', ''));
      if exercise_id = '' then
        raise exception 'Each planned exercise needs an exercise id';
      end if;
      if exercise_id = any(seen_exercises) then
        raise exception 'A training day cannot contain the same exercise twice';
      end if;
      if jsonb_typeof(exercise_item.value -> 'prescribedSets') <> 'number' then
        raise exception 'Prescribed sets must be a number';
      end if;
      prescribed_sets := (exercise_item.value ->> 'prescribedSets')::integer;
      if prescribed_sets not between 1 and 30 then
        raise exception 'Prescribed sets must be between 1 and 30';
      end if;
      if not exists (
        select 1
        from public.exercises exercises
        where exercises.model_version = requested_model_version
          and exercises.id = exercise_id
      ) then
        raise exception 'Unknown exercise %', exercise_id;
      end if;
      if not private.can_use_exercise(
        target_user_id,
        requested_model_version,
        exercise_id
      ) then
        raise exception 'Exercise is inactive or requires Premium'
          using errcode = '42501';
      end if;

      exercise_notes := left(
        coalesce(exercise_item.value ->> 'notes', ''),
        2000
      );
      insert into public.plan_day_exercises (
        plan_day_id,
        model_version,
        exercise_id,
        sort_order,
        prescribed_sets,
        notes
      ) values (
        new_day_id,
        requested_model_version,
        exercise_id,
        exercise_item.ordinality::integer - 1,
        prescribed_sets,
        exercise_notes
      );
      seen_exercises := array_append(seen_exercises, exercise_id);
    end loop;
  end loop;

  return new_program_id;
end;
$$;

revoke all on function public.create_workout_program_from_template(
  text,
  text,
  jsonb,
  boolean
) from public;
grant execute on function public.create_workout_program_from_template(
  text,
  text,
  jsonb,
  boolean
) to authenticated;

commit;
