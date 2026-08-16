import type { WorkoutSession } from "@/domain/model/types";
import {
  buildUserDataExport,
  exportFileName,
  workoutsToCsv,
} from "./data-export";

const workout: WorkoutSession = {
  id: "workout-1",
  startedAt: "2026-08-01T10:00:00.000Z",
  completedAt: "2026-08-01T11:00:00.000Z",
  modelVersion: "0.4",
  exercises: [
    {
      id: "logged-1",
      exerciseId: "EX001",
      notes: "Pause, then press",
      sets: [
        {
          id: "set-1",
          reps: 8,
          weightKg: 80,
          isWarmup: false,
          completed: true,
        },
      ],
    },
  ],
};

describe("data export", () => {
  test("builds a versioned snapshot without an empty draft", () => {
    const result = buildUserDataExport({
      generatedAt: "2026-08-07T00:00:00.000Z",
      account: { username: "petros", email: "p@example.com" },
      profile: {
        onboardingComplete: true,
        goal: "build-muscle",
        experience: "intermediate",
        trainingDays: 4,
        units: "kg",
        theme: "dark",
        language: "en",
        timeZone: "Europe/Athens",
      },
      plan: {
        id: "premium",
        code: "premium",
        name: "Premium",
        description: "",
      },
      favoriteExerciseIds: ["EX001"],
      programs: [],
      completedWorkouts: [workout],
      draftWorkout: { ...workout, exercises: [] },
    });

    expect(result.schemaVersion).toBe(1);
    expect(result.completedWorkouts).toHaveLength(1);
    expect(result.draftWorkout).toBeNull();
  });

  test("creates one CSV row per logged set and escapes notes", () => {
    const csv = workoutsToCsv([workout]);
    expect(csv).toContain("exercise_name");
    expect(csv).toContain('"Pause, then press"');
    expect(csv.split("\n")).toHaveLength(2);
  });

  test("uses a stable dated file name", () => {
    expect(exportFileName("json", new Date("2026-08-07T12:00:00Z"))).toBe(
      "muscle-stimulus-export-2026-08-07.json",
    );
  });
});
