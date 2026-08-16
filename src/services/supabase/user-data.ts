import type { WorkoutSession } from "@/domain/model/types";
import { stimulusModel } from "@/domain/model/registry";
import {
  defaultAccessSnapshot,
  visibleHistoryForAccess,
  type AccessSnapshot,
  type ExerciseAccess,
  type ExerciseAccessCatalog,
  type FeatureKey,
} from "@/features/access/access-control";
import type { UserProfile } from "@/state/app-store";
import { supabase } from "./client";

type AccountProfile = {
  username: string;
  displayName: string;
};

export type CloudUserData = {
  account: AccountProfile;
  profile: UserProfile;
  access: AccessSnapshot;
  exerciseAccessCatalog: ExerciseAccessCatalog;
  history: WorkoutSession[];
  favoriteExerciseIds: string[];
};

type AccessPayload = {
  role?: unknown;
  plan?: {
    id?: unknown;
    code?: unknown;
    name?: unknown;
    description?: unknown;
  };
  entitlements?: Record<
    string,
    { enabled?: unknown; limit?: unknown; metadata?: unknown }
  >;
};

type WorkoutRow = {
  id: string;
  client_id: string;
  model_version: string;
  started_at: string;
  completed_at: string | null;
};

type WorkoutExerciseRow = {
  id: string;
  workout_id: string;
  exercise_id: string;
  notes: string;
  sort_order: number;
};

type SetRow = {
  id: string;
  workout_exercise_id: string;
  reps: number | null;
  weight_kg: number | null;
  is_warmup: boolean;
  is_completed: boolean;
  set_index: number;
};

function getClient() {
  if (!supabase) {
    throw new Error("The Supabase client is not configured.");
  }
  return supabase;
}

async function getAuthenticatedUserId(): Promise<string> {
  const client = getClient();
  const { data, error } = await client.auth.getUser();

  if (error) throw error;
  if (!data.user) throw new Error("Authentication is required.");
  return data.user.id;
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

function getDeviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function parseAccessSnapshot(value: unknown): AccessSnapshot {
  if (!value || typeof value !== "object") return defaultAccessSnapshot;
  const payload = value as AccessPayload;
  const code = payload.plan?.code === "premium" ? "premium" : "free";
  const role = payload.role === "admin" ? "admin" : "user";
  const entitlements: AccessSnapshot["entitlements"] = {};

  for (const [featureKey, raw] of Object.entries(payload.entitlements ?? {})) {
    if (!raw || typeof raw !== "object") continue;
    entitlements[featureKey as FeatureKey] = {
      enabled: raw.enabled === true,
      limit:
        raw.limit === null ||
        (typeof raw.limit === "number" && Number.isInteger(raw.limit))
          ? raw.limit
          : null,
      metadata:
        raw.metadata &&
        typeof raw.metadata === "object" &&
        !Array.isArray(raw.metadata)
          ? (raw.metadata as Record<string, unknown>)
          : {},
    };
  }

  return {
    role,
    plan: {
      id: typeof payload.plan?.id === "string" ? payload.plan.id : code,
      code,
      name:
        typeof payload.plan?.name === "string"
          ? payload.plan.name
          : code === "premium"
            ? "Premium"
            : "Free",
      description:
        typeof payload.plan?.description === "string"
          ? payload.plan.description
          : "",
    },
    entitlements,
  };
}

export async function loadAccessData(): Promise<{
  access: AccessSnapshot;
  exerciseAccessCatalog: ExerciseAccessCatalog;
}> {
  const client = getClient();
  const [accessResult, exerciseAccessResult] = await Promise.all([
    client.rpc("get_my_access"),
    client
      .from("exercises")
      .select("id,access_tier,is_active")
      .eq("model_version", stimulusModel.model_version),
  ]);

  throwIfError(accessResult.error);
  throwIfError(exerciseAccessResult.error);

  const access = parseAccessSnapshot(accessResult.data);
  const exerciseAccessCatalog: ExerciseAccessCatalog = Object.fromEntries(
    (exerciseAccessResult.data ?? []).map(
      (exercise): [string, ExerciseAccess] => [
        String(exercise.id),
        {
          accessTier: exercise.access_tier === "free" ? "free" : "premium",
          isActive: exercise.is_active === true,
        },
      ],
    ),
  );

  return { access, exerciseAccessCatalog };
}

export async function loadUserData(userId: string): Promise<CloudUserData> {
  const client = getClient();
  const [profileResult, settingsResult, favoritesResult, accessData] =
    await Promise.all([
      client
        .from("profiles")
        .select("username,display_name,goal,experience,onboarding_complete")
        .eq("id", userId)
        .single(),
      client
        .from("user_settings")
        .select("training_days,units,language,dark_mode,time_zone")
        .eq("user_id", userId)
        .single(),
      client
        .from("favorite_exercises")
        .select("exercise_id")
        .eq("user_id", userId)
        .eq("model_version", stimulusModel.model_version),
      loadAccessData(),
    ]);

  throwIfError(profileResult.error);
  throwIfError(settingsResult.error);
  throwIfError(favoritesResult.error);

  const profileRow = profileResult.data;
  const settingsRow = settingsResult.data;
  if (!profileRow || !settingsRow) {
    throw new Error("The account profile is incomplete.");
  }
  const timeZone = getDeviceTimeZone();
  if (settingsRow.time_zone !== timeZone) {
    const timeZoneResult = await client
      .from("user_settings")
      .update({ time_zone: timeZone, updated_at: new Date().toISOString() })
      .eq("user_id", userId);
    throwIfError(timeZoneResult.error);
  }

  const workoutsResult = await client
    .from("workouts")
    .select("id,client_id,model_version,started_at,completed_at")
    .eq("user_id", userId)
    .not("completed_at", "is", null)
    .order("started_at", { ascending: false });
  throwIfError(workoutsResult.error);

  const workoutRows = (workoutsResult.data ?? []) as WorkoutRow[];
  const workoutIds = workoutRows.map((workout) => workout.id);

  let exerciseRows: WorkoutExerciseRow[] = [];
  if (workoutIds.length > 0) {
    const result = await client
      .from("workout_exercises")
      .select("id,workout_id,exercise_id,notes,sort_order")
      .in("workout_id", workoutIds)
      .order("sort_order", { ascending: true });
    throwIfError(result.error);
    exerciseRows = (result.data ?? []) as WorkoutExerciseRow[];
  }

  const workoutExerciseIds = exerciseRows.map((exercise) => exercise.id);
  let setRows: SetRow[] = [];
  if (workoutExerciseIds.length > 0) {
    const result = await client
      .from("sets")
      .select(
        "id,workout_exercise_id,reps,weight_kg,is_warmup,is_completed,set_index",
      )
      .in("workout_exercise_id", workoutExerciseIds)
      .order("set_index", { ascending: true });
    throwIfError(result.error);
    setRows = (result.data ?? []) as SetRow[];
  }

  const setsByExercise = new Map<string, SetRow[]>();
  for (const set of setRows) {
    const rows = setsByExercise.get(set.workout_exercise_id) ?? [];
    rows.push(set);
    setsByExercise.set(set.workout_exercise_id, rows);
  }

  const exercisesByWorkout = new Map<string, WorkoutExerciseRow[]>();
  for (const exercise of exerciseRows) {
    const rows = exercisesByWorkout.get(exercise.workout_id) ?? [];
    rows.push(exercise);
    exercisesByWorkout.set(exercise.workout_id, rows);
  }

  const history = visibleHistoryForAccess(
    accessData.access,
    workoutRows.map((workout) => ({
      id: workout.client_id,
      startedAt: workout.started_at,
      completedAt: workout.completed_at,
      modelVersion: workout.model_version,
      exercises: (exercisesByWorkout.get(workout.id) ?? []).map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exercise_id,
        notes: exercise.notes,
        sets: (setsByExercise.get(exercise.id) ?? []).map((set) => ({
          id: set.id,
          reps: set.reps === null ? null : Number(set.reps),
          weightKg: set.weight_kg === null ? null : Number(set.weight_kg),
          isWarmup: set.is_warmup,
          completed: set.is_completed,
        })),
      })),
    })),
  );

  return {
    account: {
      username: String(profileRow.username),
      displayName: String(profileRow.display_name ?? profileRow.username),
    },
    profile: {
      onboardingComplete: profileRow.onboarding_complete,
      goal: profileRow.goal,
      experience: profileRow.experience,
      trainingDays: settingsRow.training_days,
      units: settingsRow.units,
      theme: settingsRow.dark_mode ? "dark" : "light",
      language: settingsRow.language,
      timeZone,
    },
    access: accessData.access,
    exerciseAccessCatalog: accessData.exerciseAccessCatalog,
    history,
    favoriteExerciseIds: (favoritesResult.data ?? []).map(
      (favorite) => favorite.exercise_id,
    ),
  };
}

export async function syncUserProfile(profile: UserProfile): Promise<void> {
  const client = getClient();
  const userId = await getAuthenticatedUserId();
  const [profileResult, settingsResult] = await Promise.all([
    client
      .from("profiles")
      .update({
        goal: profile.goal,
        experience: profile.experience,
        onboarding_complete: profile.onboardingComplete,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId),
    client
      .from("user_settings")
      .update({
        training_days: profile.trainingDays,
        units: profile.units,
        language: profile.language,
        dark_mode: profile.theme !== "light",
        time_zone: profile.timeZone,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId),
  ]);

  throwIfError(profileResult.error);
  throwIfError(settingsResult.error);
}

export async function syncFavoriteExercise(
  exerciseId: string,
  favorite: boolean,
): Promise<void> {
  const client = getClient();
  const userId = await getAuthenticatedUserId();

  const result = favorite
    ? await client.from("favorite_exercises").upsert({
        user_id: userId,
        model_version: stimulusModel.model_version,
        exercise_id: exerciseId,
      })
    : await client
        .from("favorite_exercises")
        .delete()
        .eq("user_id", userId)
        .eq("model_version", stimulusModel.model_version)
        .eq("exercise_id", exerciseId);

  throwIfError(result.error);
}

export async function syncWorkout(workout: WorkoutSession): Promise<void> {
  const client = getClient();
  const { error } = await client.rpc("save_workout", {
    workout_payload: {
      clientId: workout.id,
      modelVersion: workout.modelVersion,
      startedAt: workout.startedAt,
      completedAt: workout.completedAt,
      exercises: workout.exercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        notes: exercise.notes,
        sets: exercise.sets.map((set) => ({
          reps: set.reps,
          weightKg: set.weightKg,
          isWarmup: set.isWarmup,
          completed: set.completed,
        })),
      })),
    },
  });

  throwIfError(error);
}

export async function deleteWorkoutFromCloud(workoutId: string): Promise<void> {
  const client = getClient();
  const userId = await getAuthenticatedUserId();
  const { error } = await client
    .from("workouts")
    .delete()
    .eq("user_id", userId)
    .eq("client_id", workoutId);

  throwIfError(error);
}
