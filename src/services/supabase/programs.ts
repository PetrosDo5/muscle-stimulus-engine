import { stimulusModel } from "@/domain/model/registry";
import { supabase } from "./client";

export type ProgramExercise = {
  id: string;
  modelVersion: string;
  exerciseId: string;
  sortOrder: number;
  prescribedSets: number;
  notes: string;
  createdAt: string;
};

export type ProgramDay = {
  id: string;
  dayIndex: number;
  name: string;
  createdAt: string;
  exercises: ProgramExercise[];
};

export type WorkoutProgram = {
  id: string;
  name: string;
  daysPerWeek: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  days: ProgramDay[];
};

type ProgramRow = {
  id: string;
  name: string;
  days_per_week: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  plan_days: {
    id: string;
    day_index: number;
    name: string;
    created_at: string;
    plan_day_exercises: {
      id: string;
      model_version: string;
      exercise_id: string;
      sort_order: number;
      prescribed_sets: number | null;
      notes: string;
      created_at: string;
    }[];
  }[];
};

const programSelection = `
  id,
  name,
  days_per_week,
  is_active,
  created_at,
  updated_at,
  plan_days(
    id,
    day_index,
    name,
    created_at,
    plan_day_exercises(
      id,
      model_version,
      exercise_id,
      sort_order,
      prescribed_sets,
      notes,
      created_at
    )
  )
`;

function getClient() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function throwIfError(error: { message: string } | null): void {
  if (!error) return;
  if (error.message.includes("program limit")) {
    throw new Error(
      "Your current plan has reached its training-program limit.",
    );
  }
  if (error.message.includes("Active program limit")) {
    throw new Error("Your current plan has reached its active-program limit.");
  }
  if (error.message.includes("requires Premium")) {
    throw new Error("This exercise requires Premium.");
  }
  throw new Error(error.message);
}

function mapProgram(row: ProgramRow): WorkoutProgram {
  return {
    id: String(row.id),
    name: String(row.name),
    daysPerWeek: Number(row.days_per_week),
    isActive: row.is_active === true,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    days: (row.plan_days ?? [])
      .map((day) => ({
        id: String(day.id),
        dayIndex: Number(day.day_index),
        name: String(day.name),
        createdAt: String(day.created_at),
        exercises: (day.plan_day_exercises ?? [])
          .map((exercise) => ({
            id: String(exercise.id),
            modelVersion: String(exercise.model_version),
            exerciseId: String(exercise.exercise_id),
            sortOrder: Number(exercise.sort_order),
            prescribedSets: Number(exercise.prescribed_sets ?? 3),
            notes: String(exercise.notes ?? ""),
            createdAt: String(exercise.created_at),
          }))
          .sort((left, right) => left.sortOrder - right.sortOrder),
      }))
      .sort((left, right) => left.dayIndex - right.dayIndex),
  };
}

export async function loadPrograms(): Promise<WorkoutProgram[]> {
  const { data, error } = await getClient()
    .from("workout_plans")
    .select(programSelection)
    .order("updated_at", { ascending: false });
  throwIfError(error);
  return ((data ?? []) as unknown as ProgramRow[]).map(mapProgram);
}

export async function loadProgram(id: string): Promise<WorkoutProgram> {
  const { data, error } = await getClient()
    .from("workout_plans")
    .select(programSelection)
    .eq("id", id)
    .maybeSingle();
  throwIfError(error);
  if (!data) throw new Error("Training program not found.");
  return mapProgram(data as unknown as ProgramRow);
}

export async function createProgram(input: {
  name: string;
  daysPerWeek: number;
  isActive?: boolean;
}): Promise<string> {
  const { data, error } = await getClient().rpc("create_workout_program", {
    requested_name: input.name.trim(),
    requested_days_per_week: input.daysPerWeek,
    requested_is_active: input.isActive ?? true,
  });
  throwIfError(error);
  if (typeof data !== "string") {
    throw new Error("The training program could not be created.");
  }
  return data;
}

export async function createStarterProgram(input: {
  name: string;
  isActive?: boolean;
  days: {
    name: string;
    exercises: {
      exerciseId: string;
      prescribedSets: number;
      notes?: string;
    }[];
  }[];
}): Promise<string> {
  const { data, error } = await getClient().rpc(
    "create_workout_program_from_template",
    {
      requested_name: input.name.trim(),
      requested_model_version: stimulusModel.model_version,
      requested_days: input.days,
      requested_is_active: input.isActive ?? true,
    },
  );
  throwIfError(error);
  if (typeof data !== "string") {
    throw new Error("The starter program could not be created.");
  }
  return data;
}

export async function updateProgram(
  id: string,
  input: { name?: string; isActive?: boolean },
): Promise<void> {
  const changes: { name?: string; is_active?: boolean } = {};
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (name.length < 1 || name.length > 120) {
      throw new Error("Program name must contain 1 to 120 characters.");
    }
    changes.name = name;
  }
  if (input.isActive !== undefined) changes.is_active = input.isActive;
  if (Object.keys(changes).length === 0) return;

  const { error } = await getClient()
    .from("workout_plans")
    .update(changes)
    .eq("id", id);
  throwIfError(error);
}

export async function deleteProgram(id: string): Promise<void> {
  const { error } = await getClient()
    .from("workout_plans")
    .delete()
    .eq("id", id);
  throwIfError(error);
}

export async function updateProgramDay(
  id: string,
  name: string,
): Promise<void> {
  const normalized = name.trim();
  if (normalized.length < 1 || normalized.length > 120) {
    throw new Error("Day name must contain 1 to 120 characters.");
  }
  const { error } = await getClient()
    .from("plan_days")
    .update({ name: normalized })
    .eq("id", id);
  throwIfError(error);
}

export async function addProgramExercise(
  dayId: string,
  exerciseId: string,
  prescribedSets = 3,
): Promise<void> {
  const client = getClient();
  const { data: existing, error: existingError } = await client
    .from("plan_day_exercises")
    .select("exercise_id,sort_order")
    .eq("plan_day_id", dayId)
    .order("sort_order", { ascending: false });
  throwIfError(existingError);
  if ((existing ?? []).some((item) => item.exercise_id === exerciseId)) {
    throw new Error("This exercise is already in the selected day.");
  }
  const nextSortOrder = (existing?.[0]?.sort_order ?? -1) + 1;
  const { error } = await client.from("plan_day_exercises").insert({
    plan_day_id: dayId,
    model_version: stimulusModel.model_version,
    exercise_id: exerciseId,
    sort_order: nextSortOrder,
    prescribed_sets: Math.max(1, Math.min(30, Math.round(prescribedSets))),
    notes: "",
  });
  throwIfError(error);
}

export async function updateProgramExercise(
  id: string,
  input: { prescribedSets?: number; notes?: string },
): Promise<void> {
  const changes: { prescribed_sets?: number; notes?: string } = {};
  if (input.prescribedSets !== undefined) {
    changes.prescribed_sets = Math.max(
      1,
      Math.min(30, Math.round(input.prescribedSets)),
    );
  }
  if (input.notes !== undefined) changes.notes = input.notes.slice(0, 2000);
  if (Object.keys(changes).length === 0) return;
  const { error } = await getClient()
    .from("plan_day_exercises")
    .update(changes)
    .eq("id", id);
  throwIfError(error);
}

export async function removeProgramExercise(id: string): Promise<void> {
  const client = getClient();
  const { data: target, error: targetError } = await client
    .from("plan_day_exercises")
    .select("plan_day_id,sort_order")
    .eq("id", id)
    .maybeSingle();
  throwIfError(targetError);
  if (!target) return;

  const { error } = await client
    .from("plan_day_exercises")
    .delete()
    .eq("id", id);
  throwIfError(error);

  const { data: remaining, error: remainingError } = await client
    .from("plan_day_exercises")
    .select("id,sort_order")
    .eq("plan_day_id", target.plan_day_id)
    .gt("sort_order", target.sort_order)
    .order("sort_order", { ascending: true });
  throwIfError(remainingError);

  for (const exercise of remaining ?? []) {
    const { error: reorderError } = await client
      .from("plan_day_exercises")
      .update({ sort_order: exercise.sort_order - 1 })
      .eq("id", exercise.id);
    throwIfError(reorderError);
  }
}
