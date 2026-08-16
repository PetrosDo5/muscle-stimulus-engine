import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import EditWorkoutScreen from "@/app/history/[id]";
import type { WorkoutSession } from "@/domain/model/types";
import { useAppStore } from "@/state/app-store";

jest.mock("@react-native-async-storage/async-storage", () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("expo-router", () => ({
  router: {
    back: jest.fn(),
    dismissTo: jest.fn(),
    push: jest.fn(),
  },
  useLocalSearchParams: () => ({ id: "editable-workout" }),
}));

const completedWorkout: WorkoutSession = {
  id: "editable-workout",
  startedAt: "2026-08-16T12:00:00.000Z",
  completedAt: "2026-08-16T13:00:00.000Z",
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

describe("saved workout editor", () => {
  beforeEach(() => {
    (router.dismissTo as jest.Mock).mockClear();
    useAppStore.setState({
      ownerId: null,
      history: [completedWorkout],
      editingWorkout: null,
    });
  });

  test("offers exercise editing and requires confirmation before deletion", async () => {
    const screen = await render(<EditWorkoutScreen />);

    expect(screen.getByText("+ Add exercise")).toBeTruthy();
    expect(screen.getByText("Save changes")).toBeTruthy();

    await fireEvent.press(screen.getByText("Delete workout"));

    expect(screen.getByText("Delete this workout?")).toBeTruthy();
    expect(useAppStore.getState().history).toHaveLength(1);

    await fireEvent.press(screen.getByText("Yes, delete workout"));

    expect(useAppStore.getState().history).toHaveLength(0);
    expect(router.dismissTo).toHaveBeenCalledWith("/(tabs)/workouts");
  });
});
