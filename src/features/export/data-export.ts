import { Platform, Share } from "react-native";
import type { WorkoutSession } from "@/domain/model/types";
import { exercisesById } from "@/domain/model/registry";
import type { AccessSnapshot } from "@/features/access/access-control";
import type { WorkoutProgram } from "@/services/supabase/programs";
import type { UserProfile } from "@/state/app-store";

export type ExportAccount = {
  username: string;
  email: string;
};

export type UserDataExport = {
  schemaVersion: 1;
  generatedAt: string;
  account: ExportAccount;
  profile: UserProfile;
  plan: AccessSnapshot["plan"];
  favoriteExerciseIds: string[];
  programs: WorkoutProgram[];
  completedWorkouts: WorkoutSession[];
  draftWorkout: WorkoutSession | null;
};

export function buildUserDataExport(input: {
  generatedAt?: string;
  account: ExportAccount;
  profile: UserProfile;
  plan: AccessSnapshot["plan"];
  favoriteExerciseIds: string[];
  programs: WorkoutProgram[];
  completedWorkouts: WorkoutSession[];
  draftWorkout?: WorkoutSession | null;
}): UserDataExport {
  return {
    schemaVersion: 1,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    account: { ...input.account },
    profile: { ...input.profile },
    plan: { ...input.plan },
    favoriteExerciseIds: [...input.favoriteExerciseIds],
    programs: input.programs,
    completedWorkouts: input.completedWorkouts,
    draftWorkout:
      input.draftWorkout && input.draftWorkout.exercises.length > 0
        ? input.draftWorkout
        : null,
  };
}

function csvCell(value: string | number | boolean | null): string {
  if (value === null) return "";
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function workoutsToCsv(workouts: WorkoutSession[]): string {
  const header = [
    "workout_id",
    "started_at",
    "completed_at",
    "model_version",
    "exercise_order",
    "exercise_id",
    "exercise_name",
    "exercise_notes",
    "set_order",
    "reps",
    "weight_kg",
    "is_warmup",
    "is_completed",
  ];
  const rows: (string | number | boolean | null)[][] = [header];

  for (const workout of workouts) {
    workout.exercises.forEach((loggedExercise, exerciseIndex) => {
      const exercise = exercisesById.get(loggedExercise.exerciseId);
      if (loggedExercise.sets.length === 0) {
        rows.push([
          workout.id,
          workout.startedAt,
          workout.completedAt,
          workout.modelVersion,
          exerciseIndex + 1,
          loggedExercise.exerciseId,
          exercise?.name ?? loggedExercise.exerciseId,
          loggedExercise.notes,
          null,
          null,
          null,
          false,
          false,
        ]);
        return;
      }
      loggedExercise.sets.forEach((set, setIndex) => {
        rows.push([
          workout.id,
          workout.startedAt,
          workout.completedAt,
          workout.modelVersion,
          exerciseIndex + 1,
          loggedExercise.exerciseId,
          exercise?.name ?? loggedExercise.exerciseId,
          loggedExercise.notes,
          setIndex + 1,
          set.reps,
          set.weightKg,
          set.isWarmup,
          set.completed,
        ]);
      });
    });
  }

  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

export function exportFileName(
  extension: "json" | "csv",
  now = new Date(),
): string {
  const date = now.toISOString().slice(0, 10);
  return `muscle-stimulus-export-${date}.${extension}`;
}

export async function saveTextExport(
  filename: string,
  content: string,
  mimeType: string,
): Promise<void> {
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
    return;
  }

  await Share.share({
    title: filename,
    message: content,
  });
}
