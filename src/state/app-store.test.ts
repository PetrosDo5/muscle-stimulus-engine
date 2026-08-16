import type { WorkoutSession } from "@/domain/model/types";
import {
  defaultAccessSnapshot,
  type AccessSnapshot,
} from "@/features/access/access-control";
import { useAppStore } from "./app-store";

jest.mock("@react-native-async-storage/async-storage", () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

const completedWorkout: WorkoutSession = {
  id: "workout-history-1",
  startedAt: "2026-07-24T18:00:00.000Z",
  completedAt: "2026-07-24T19:00:00.000Z",
  modelVersion: "0.4",
  exercises: [
    {
      id: "logged-exercise-1",
      exerciseId: "EX001",
      notes: "Original note",
      sets: [
        {
          id: "set-1",
          reps: 10,
          weightKg: 80,
          isWarmup: false,
          completed: true,
        },
      ],
    },
  ],
};

const premiumAccess: AccessSnapshot = {
  ...defaultAccessSnapshot,
  plan: {
    id: "premium",
    code: "premium",
    name: "Premium",
    description: "",
  },
  entitlements: {
    ...defaultAccessSnapshot.entitlements,
    full_exercise_library: { enabled: true, limit: null, metadata: {} },
    full_history: { enabled: true, limit: null, metadata: {} },
  },
};

describe("completed workout editing", () => {
  beforeEach(() => {
    useAppStore.setState({
      ownerId: null,
      history: [completedWorkout],
      editingWorkout: null,
      access: premiumAccess,
      exerciseAccessCatalog: {
        EX001: { accessTier: "free", isActive: true },
        EX002: { accessTier: "free", isActive: true },
      },
      currentWorkoutDateCustomized: false,
    });
  });

  test("keeps edits isolated until Save changes", () => {
    expect(
      useAppStore.getState().startEditingWorkout(completedWorkout.id),
    ).toBe(true);

    useAppStore
      .getState()
      .updateSet(
        "logged-exercise-1",
        "set-1",
        { reps: 12, weightKg: 85 },
        "editing",
      );
    useAppStore.getState().addExercise("EX002", "editing");

    expect(useAppStore.getState().history).toEqual([completedWorkout]);
    expect(useAppStore.getState().editingWorkout?.exercises).toHaveLength(2);

    useAppStore.getState().cancelEditingWorkout();

    expect(useAppStore.getState().editingWorkout).toBeNull();
    expect(useAppStore.getState().history).toEqual([completedWorkout]);
  });

  test("updates the same workout instead of creating a duplicate", () => {
    useAppStore.getState().startEditingWorkout(completedWorkout.id);
    useAppStore
      .getState()
      .updateSet(
        "logged-exercise-1",
        "set-1",
        { reps: 12, weightKg: 85 },
        "editing",
      );

    const saved = useAppStore.getState().saveEditingWorkout();
    const history = useAppStore.getState().history;

    expect(saved?.id).toBe(completedWorkout.id);
    expect(history).toHaveLength(1);
    expect(history[0]?.id).toBe(completedWorkout.id);
    expect(history[0]?.exercises[0]?.sets[0]).toMatchObject({
      reps: 12,
      weightKg: 85,
    });
    expect(useAppStore.getState().editingWorkout).toBeNull();
  });

  test("deletes a completed workout and clears its editing draft", () => {
    useAppStore.getState().startEditingWorkout(completedWorkout.id);

    const deleted = useAppStore.getState().deleteWorkout(completedWorkout.id);

    expect(deleted).toBe(true);
    expect(useAppStore.getState().history).toHaveLength(0);
    expect(useAppStore.getState().editingWorkout).toBeNull();
  });

  test("changes a saved workout date and reorders calendar history", () => {
    const newerWorkout: WorkoutSession = {
      ...completedWorkout,
      id: "workout-history-2",
      startedAt: "2026-08-05T18:00:00.000Z",
    };
    useAppStore.setState({ history: [newerWorkout, completedWorkout] });
    useAppStore.getState().startEditingWorkout(completedWorkout.id);
    useAppStore
      .getState()
      .setWorkoutStartedAt("2026-08-06T09:15:00.000Z", "editing");

    useAppStore.getState().saveEditingWorkout();

    expect(useAppStore.getState().history.map((workout) => workout.id)).toEqual(
      [completedWorkout.id, newerWorkout.id],
    );
    expect(useAppStore.getState().history[0]?.startedAt).toBe(
      "2026-08-06T09:15:00.000Z",
    );
  });

  test("keeps a manually selected date for a new workout", () => {
    useAppStore.setState({
      currentWorkout: {
        id: "current-workout",
        startedAt: "2026-08-06T10:00:00.000Z",
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: false,
    });

    useAppStore
      .getState()
      .setWorkoutStartedAt("2026-07-24T09:05:00.000Z", "current");
    useAppStore.getState().prepareCurrentWorkoutDate();
    useAppStore.getState().addExercise("EX001");

    expect(useAppStore.getState().currentWorkout.startedAt).toBe(
      "2026-07-24T09:05:00.000Z",
    );
    expect(useAppStore.getState().currentWorkoutDateCustomized).toBe(true);
  });

  test("requires a confirmed date before adding the first exercise", () => {
    useAppStore.setState({
      currentWorkout: {
        id: "current-workout",
        startedAt: "2026-08-06T10:00:00.000Z",
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: false,
    });

    useAppStore.getState().addExercise("EX001");
    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(0);

    useAppStore
      .getState()
      .setWorkoutStartedAt("2026-08-06T09:15:00.000Z", "current");
    useAppStore.getState().addExercise("EX001");

    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(1);
  });

  test("does not add a Premium or inactive exercise to a Free workout", () => {
    const exerciseAccessCatalog = {
      EX001: { accessTier: "free" as const, isActive: true },
      EX003: { accessTier: "premium" as const, isActive: true },
    };
    useAppStore.setState({
      access: defaultAccessSnapshot,
      exerciseAccessCatalog,
      currentWorkout: {
        id: "current-workout",
        startedAt: new Date().toISOString(),
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: true,
    });

    useAppStore.getState().addExercise("EX003");
    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(0);

    useAppStore.getState().addExercise("EX001");
    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(1);

    useAppStore.setState({
      access: premiumAccess,
      exerciseAccessCatalog: {
        ...exerciseAccessCatalog,
        EX003: { accessTier: "premium", isActive: false },
      },
    });
    useAppStore.getState().addExercise("EX003");
    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(1);
  });

  test("starts a confirmed workout from an exact program preview", () => {
    const startedAt = new Date().toISOString();
    useAppStore.setState({
      access: premiumAccess,
      exerciseAccessCatalog: {
        EX001: { accessTier: "free", isActive: true },
        EX002: { accessTier: "free", isActive: true },
      },
      currentWorkout: {
        id: "planned-workout",
        startedAt,
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: true,
    });

    const started = useAppStore.getState().startWorkoutFromPlan([
      { exerciseId: "EX001", prescribedSets: 2 },
      { exerciseId: "EX002", prescribedSets: 4, notes: "Controlled reps" },
    ]);

    expect(started).toBe(true);
    expect(useAppStore.getState().currentWorkout.startedAt).toBe(startedAt);
    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(2);
    expect(
      useAppStore.getState().currentWorkout.exercises[0]!.sets,
    ).toHaveLength(2);
    expect(
      useAppStore.getState().currentWorkout.exercises[1]!.sets,
    ).toHaveLength(4);
    expect(useAppStore.getState().currentWorkout.exercises[1]!.notes).toBe(
      "Controlled reps",
    );
  });

  test("never overwrites a draft workout without explicit confirmation", () => {
    useAppStore.setState({
      access: premiumAccess,
      exerciseAccessCatalog: {
        EX001: { accessTier: "free", isActive: true },
        EX002: { accessTier: "free", isActive: true },
      },
      currentWorkout: {
        id: "draft-workout",
        startedAt: new Date().toISOString(),
        completedAt: null,
        modelVersion: "0.4",
        exercises: [completedWorkout.exercises[0]!],
      },
      currentWorkoutDateCustomized: true,
    });

    expect(
      useAppStore
        .getState()
        .startWorkoutFromPlan([{ exerciseId: "EX002", prescribedSets: 3 }]),
    ).toBe(false);
    expect(useAppStore.getState().currentWorkout.exercises[0]!.exerciseId).toBe(
      "EX001",
    );

    expect(
      useAppStore
        .getState()
        .startWorkoutFromPlan([{ exerciseId: "EX002", prescribedSets: 3 }], {
          replace: true,
        }),
    ).toBe(true);
    expect(useAppStore.getState().currentWorkout.exercises[0]!.exerciseId).toBe(
      "EX002",
    );
  });

  test("rejects an unavailable plan exercise without adding a partial workout", () => {
    useAppStore.setState({
      access: defaultAccessSnapshot,
      exerciseAccessCatalog: {
        EX001: { accessTier: "free", isActive: true },
        EX003: { accessTier: "premium", isActive: true },
      },
      currentWorkout: {
        id: "planned-workout",
        startedAt: new Date().toISOString(),
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: true,
    });

    expect(
      useAppStore.getState().startWorkoutFromPlan([
        { exerciseId: "EX001", prescribedSets: 3 },
        { exerciseId: "EX003", prescribedSets: 3 },
      ]),
    ).toBe(false);
    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(0);
  });

  test("requires the workout date before starting from a program", () => {
    useAppStore.setState({
      access: premiumAccess,
      exerciseAccessCatalog: {
        EX001: { accessTier: "free", isActive: true },
      },
      currentWorkout: {
        id: "planned-workout",
        startedAt: new Date().toISOString(),
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: false,
    });

    expect(
      useAppStore
        .getState()
        .startWorkoutFromPlan([{ exerciseId: "EX001", prescribedSets: 3 }]),
    ).toBe(false);
    expect(useAppStore.getState().currentWorkout.exercises).toHaveLength(0);
  });

  test("applies a program date only when the preview is confirmed", () => {
    const selectedStart = new Date().toISOString();
    useAppStore.setState({
      access: premiumAccess,
      exerciseAccessCatalog: {
        EX001: { accessTier: "free", isActive: true },
      },
      currentWorkout: {
        id: "planned-workout",
        startedAt: "2026-01-01T10:00:00.000Z",
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: false,
    });

    expect(
      useAppStore
        .getState()
        .startWorkoutFromPlan([{ exerciseId: "EX001", prescribedSets: 3 }], {
          startedAt: selectedStart,
        }),
    ).toBe(true);
    expect(useAppStore.getState().currentWorkout.startedAt).toBe(selectedStart);
    expect(useAppStore.getState().currentWorkoutDateCustomized).toBe(true);
  });
});
