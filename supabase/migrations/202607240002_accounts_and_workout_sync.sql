begin;

create extension if not exists citext with schema extensions;

alter table public.profiles
add column username extensions.citext;

alter table public.profiles
add column onboarding_complete boolean not null default false;

update public.profiles
set username = 'athlete_' || left(replace(id::text, '-', ''), 12)
where username is null;

alter table public.profiles
alter column username set not null;

alter table public.profiles
add constraint profiles_username_format
check (username::text ~ '^[a-z0-9_]{3,24}$');

create unique index profiles_username_unique
on public.profiles (username);

alter table public.workouts
add column client_id text;

update public.workouts
set client_id = id::text
where client_id is null;

alter table public.workouts
alter column client_id set not null;

alter table public.workouts
add constraint workouts_client_id_length
check (char_length(client_id) between 1 and 120);

create unique index workouts_user_client_id_unique
on public.workouts (user_id, client_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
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

  return new;
end;
$$;

create or replace function public.save_workout(workout_payload jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_user_id uuid;
  saved_workout_id uuid;
  saved_exercise_id uuid;
  exercise_record record;
  set_record record;
begin
  current_user_id := auth.uid();

  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if coalesce(workout_payload ->> 'clientId', '') = '' then
    raise exception 'clientId is required';
  end if;

  insert into public.workouts (
    user_id,
    client_id,
    model_version,
    started_at,
    completed_at,
    notes
  )
  values (
    current_user_id,
    workout_payload ->> 'clientId',
    workout_payload ->> 'modelVersion',
    (workout_payload ->> 'startedAt')::timestamptz,
    nullif(workout_payload ->> 'completedAt', '')::timestamptz,
    coalesce(workout_payload ->> 'notes', '')
  )
  on conflict (user_id, client_id) do update
  set
    model_version = excluded.model_version,
    started_at = excluded.started_at,
    completed_at = excluded.completed_at,
    notes = excluded.notes,
    updated_at = now()
  returning id into saved_workout_id;

  delete from public.workout_exercises
  where workout_id = saved_workout_id;

  for exercise_record in
    select item, position
    from jsonb_array_elements(
      coalesce(workout_payload -> 'exercises', '[]'::jsonb)
    ) with ordinality as exercises(item, position)
  loop
    insert into public.workout_exercises (
      workout_id,
      model_version,
      exercise_id,
      sort_order,
      notes
    )
    values (
      saved_workout_id,
      workout_payload ->> 'modelVersion',
      exercise_record.item ->> 'exerciseId',
      (exercise_record.position - 1)::smallint,
      coalesce(exercise_record.item ->> 'notes', '')
    )
    returning id into saved_exercise_id;

    for set_record in
      select item, position
      from jsonb_array_elements(
        coalesce(exercise_record.item -> 'sets', '[]'::jsonb)
      ) with ordinality as workout_sets(item, position)
    loop
      insert into public.sets (
        workout_exercise_id,
        set_index,
        reps,
        weight_kg,
        is_warmup,
        is_completed,
        completed_at
      )
      values (
        saved_exercise_id,
        set_record.position::smallint,
        nullif(set_record.item ->> 'reps', '')::numeric,
        nullif(set_record.item ->> 'weightKg', '')::numeric,
        coalesce((set_record.item ->> 'isWarmup')::boolean, false),
        coalesce((set_record.item ->> 'completed')::boolean, true),
        case
          when coalesce((set_record.item ->> 'completed')::boolean, true)
            then coalesce(
              nullif(workout_payload ->> 'completedAt', '')::timestamptz,
              now()
            )
          else null
        end
      );
    end loop;
  end loop;

  return saved_workout_id;
end;
$$;

revoke all on function public.save_workout(jsonb) from public;
grant execute on function public.save_workout(jsonb) to authenticated;

commit;
