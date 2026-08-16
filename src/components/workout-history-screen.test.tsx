import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import WorkoutHistoryScreen from "@/app/history";
import type { WorkoutSession } from "@/domain/model/types";
import {
  defaultAccessSnapshot,
  type AccessSnapshot,
} from "@/features/access/access-control";
import { useAppStore } from "@/state/app-store";

jest.mock("@react-native-async-storage/async-storage", () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));

const completedWorkout: WorkoutSession = {
  id: "workout-history-screen",
  startedAt: "2026-07-24T18:00:00.000Z",
  completedAt: "2026-07-24T19:00:00.000Z",
  modelVersion: "0.4",
  exercises: [
    {
      id: "logged-exercise-1",
      exerciseId: "EX001",
      notes: "",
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

describe("workout history screen", () => {
  beforeEach(() => {
    (router.push as jest.Mock).mockClear();
    useAppStore.setState({
      ownerId: null,
      history: [completedWorkout],
      editingWorkout: null,
      access: {
        ...defaultAccessSnapshot,
        plan: {
          id: "premium",
          code: "premium",
          name: "Premium",
          description: "",
        },
        entitlements: {
          ...defaultAccessSnapshot.entitlements,
          full_history: { enabled: true, limit: null, metadata: {} },
        },
      } satisfies AccessSnapshot,
    });
  });

  test("shows completed workouts and opens one for editing", async () => {
    const screen = await render(<WorkoutHistoryScreen />);

    expect(screen.getByText("Your training, day by day.")).toBeTruthy();
    expect(screen.getByText("Jump to today")).toBeTruthy();

    await fireEvent.press(screen.getByText("All workouts"));

    expect(screen.getByText("Edit workout →")).toBeTruthy();
    expect(screen.getByText("working sets")).toBeTruthy();

    await fireEvent.press(screen.getByText("Edit workout →"));

    expect(useAppStore.getState().editingWorkout?.id).toBe(completedWorkout.id);
    expect(router.push).toHaveBeenCalledWith({
      pathname: "/history/[id]",
      params: { id: completedWorkout.id },
    });
  });
});
