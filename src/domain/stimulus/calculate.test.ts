import { stimulusModel } from "../model/registry";
import type { WorkoutSession } from "../model/types";
import {
  calculateSessionStimulus,
  calculateWeeklyCompletion,
  getCompletionStatus,
} from "./calculate";
import { getSessionWarnings } from "./warnings";

function workout(
  exerciseId: string,
  sets: WorkoutSession["exercises"][number]["sets"],
): WorkoutSession {
  return {
    id: "workout-test",
    startedAt: "2026-07-24T08:00:00.000Z",
    completedAt: null,
    modelVersion: stimulusModel.model_version,
    exercises: [
      {
        id: "logged-exercise",
        exerciseId,
        notes: "",
        sets,
      },
    ],
  };
}

const workingSet = (id: string, weightKg = 80) => ({
  id,
  reps: 10,
  weightKg,
  isWarmup: false,
  completed: true,
});

describe("Muscle Stimulus Engine", () => {
  test("uses the immutable source model", () => {
    expect(stimulusModel.model_version).toBe("0.4");
    expect(stimulusModel.muscles).toHaveLength(22);
    expect(stimulusModel.exercises).toHaveLength(320);
  });

  test("multiplies completed working sets by exercise coefficients", () => {
    const session = workout("EX001", [
      workingSet("one"),
      workingSet("two"),
      workingSet("three"),
    ]);
    const result = calculateSessionStimulus(session, stimulusModel);

    expect(result.totalWorkingSets).toBe(3);
    expect(result.muscles.Chest_Mid?.ect).toBe(30);
    expect(result.muscles.Triceps?.ect).toBe(15);
    expect(result.muscles.Delts_Front?.ect).toBe(12);
  });

  test("warm-ups and incomplete sets contribute zero", () => {
    const session = workout("EX001", [
      workingSet("working"),
      { ...workingSet("warmup"), isWarmup: true },
      { ...workingSet("incomplete"), completed: false },
    ]);
    const result = calculateSessionStimulus(session, stimulusModel);

    expect(result.totalWorkingSets).toBe(1);
    expect(result.muscles.Chest_Mid?.ect).toBe(10);
  });

  test("weight and reps do not modify ECT", () => {
    const light = calculateSessionStimulus(
      workout("EX001", [workingSet("light", 20)]),
      stimulusModel,
    );
    const heavy = calculateSessionStimulus(
      workout("EX001", [{ ...workingSet("heavy", 200), reps: 2 }]),
      stimulusModel,
    );

    expect(light.muscles.Chest_Mid?.ect).toBe(heavy.muscles.Chest_Mid?.ect);
  });

  test("selects weekly targets from training days", () => {
    const session = workout("EX001", [
      workingSet("one"),
      workingSet("two"),
      workingSet("three"),
    ]);
    const threeDay = calculateWeeklyCompletion(
      [session],
      stimulusModel,
      3,
    ).find((muscle) => muscle.muscleId === "Chest_Mid");
    const sixDay = calculateWeeklyCompletion([session], stimulusModel, 6).find(
      (muscle) => muscle.muscleId === "Chest_Mid",
    );

    expect(threeDay?.targetEct).toBe(120);
    expect(sixDay?.targetEct).toBe(142);
    expect(threeDay?.completionRatio).toBeCloseTo(0.25);
  });

  test("classifies completion and caps only the displayed ratio", () => {
    expect(getCompletionStatus(0.1)).toBe("minimal");
    expect(getCompletionStatus(0.5)).toBe("under");
    expect(getCompletionStatus(1)).toBe("onTarget");
    expect(getCompletionStatus(1.2)).toBe("over");
  });

  test("warns above a session cap without removing ECT", () => {
    const session = workout(
      "EX001",
      Array.from({ length: 6 }, (_, index) => workingSet(`${index}`)),
    );
    const result = calculateSessionStimulus(session, stimulusModel);
    const warnings = getSessionWarnings(result);

    expect(result.muscles.Chest_Mid?.ect).toBe(60);
    expect(warnings).toContainEqual({
      muscleId: "Chest_Mid",
      ect: 60,
      softCapEct: 50,
    });
  });
});
