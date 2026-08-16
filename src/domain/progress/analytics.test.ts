import type { StimulusModel, WorkoutSession } from "@/domain/model/types";
import {
  buildCompletedWeekAverage,
  buildMonthToDateComparison,
  buildWeeklyTrend,
  buildWeekToDateComparison,
  calculateTrainingTotals,
  compareWeekToDateMuscleStimulus,
  percentageChange,
} from "./analytics";

const model: StimulusModel = {
  model_version: "test",
  unit: "ECT",
  full_direct_set_equivalent: 1,
  rules: {
    weight_affects_ect: false,
    reps_affect_ect: false,
    logged_sets_assumed_working_sets: true,
    warmup_sets_ect: 0,
  },
  muscles: [
    {
      muscle_id: "Chest",
      name_gr: "Chest",
      size_class: "Large",
      base_set_equiv_3_days: 10,
      weekly_targets_ect: {
        "1": 6,
        "2": 8,
        "3": 10,
        "4": 12,
        "5": 14,
        "6": 16,
      },
    },
  ],
  exercises: [
    {
      exercise_id: "PRESS",
      name: "Press",
      category: "Chest",
      subcategory: "Mid chest",
      description: "Press",
      movement_pattern: "Press",
      equipment: "Barbell",
      confidence: "Moderate",
      notes: "",
      ect_per_working_set: { Chest: 1 },
    },
  ],
};

function workout(
  id: string,
  date: Date,
  sets: {
    completed?: boolean;
    isWarmup?: boolean;
    reps?: number | null;
    weightKg?: number | null;
  }[] = [{ reps: 10, weightKg: 50 }],
): WorkoutSession {
  return {
    id,
    startedAt: date.toISOString(),
    completedAt: date.toISOString(),
    modelVersion: "test",
    exercises: [
      {
        id: `${id}-exercise`,
        exerciseId: "PRESS",
        notes: "",
        sets: sets.map((set, index) => ({
          id: `${id}-set-${index}`,
          completed: set.completed ?? true,
          isWarmup: set.isWarmup ?? false,
          reps: set.reps ?? null,
          weightKg: set.weightKg ?? null,
        })),
      },
    ],
  };
}

describe("progress analytics", () => {
  test("uses completed non-warm-up sets and keeps load volume separate from ECT", () => {
    const session = workout("one", new Date(2026, 7, 6, 10), [
      { reps: 10, weightKg: 50 },
      { reps: 8, weightKg: 60 },
      { reps: 5, weightKg: 40, isWarmup: true },
      { reps: 10, weightKg: 70, completed: false },
      { reps: 12, weightKg: null },
      { reps: 0, weightKg: 50 },
    ]);

    expect(calculateTrainingTotals([session], model)).toEqual({
      sessions: 1,
      workingSets: 4,
      weightedSets: 2,
      volumeKgReps: 980,
    });
  });

  test("compares week-to-date with the same elapsed window one week earlier", () => {
    const now = new Date(2026, 7, 6, 12);
    const history = [
      workout("current", new Date(2026, 7, 5, 10)),
      workout("previous-matched", new Date(2026, 6, 29, 10)),
      workout("previous-later", new Date(2026, 6, 31, 18)),
    ];
    const comparison = buildWeekToDateComparison(history, model, now);

    expect(comparison.current.totals.sessions).toBe(1);
    expect(comparison.previous.totals.sessions).toBe(1);
    expect(compareWeekToDateMuscleStimulus(history, model, now)[0]).toEqual({
      muscleId: "Chest",
      currentEct: 1,
      previousEct: 1,
      deltaEct: 0,
    });
  });

  test("compares month-to-date with the same day and time in the prior month", () => {
    const now = new Date(2026, 7, 6, 12);
    const history = [
      workout("current", new Date(2026, 7, 4, 10)),
      workout("previous-matched", new Date(2026, 6, 4, 10)),
      workout("previous-later", new Date(2026, 6, 8, 10)),
    ];
    const comparison = buildMonthToDateComparison(history, model, now);

    expect(comparison.current.totals.sessions).toBe(1);
    expect(comparison.previous.totals.sessions).toBe(1);
  });

  test("builds 4/8/12 week windows and excludes the partial current week from averages", () => {
    const now = new Date(2026, 7, 6, 12);
    const history = [
      workout("current", new Date(2026, 7, 5, 10)),
      workout("last-week", new Date(2026, 6, 29, 10), [
        { reps: 10, weightKg: 50 },
        { reps: 10, weightKg: 50 },
      ]),
    ];

    expect(buildWeeklyTrend(history, model, 4, now)).toHaveLength(4);
    expect(buildWeeklyTrend(history, model, 8, now)).toHaveLength(8);
    expect(buildWeeklyTrend(history, model, 12, now)).toHaveLength(12);
    expect(buildCompletedWeekAverage(history, model, 4, now).workingSets).toBe(
      0.5,
    );
  });

  test("does not invent a percentage when the comparison baseline is zero", () => {
    expect(percentageChange(10, 0)).toBeNull();
    expect(percentageChange(0, 0)).toBe(0);
    expect(percentageChange(15, 10)).toBe(50);
  });
});
