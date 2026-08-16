import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import WorkoutDateTimeScreen from "@/app/workout-date-time";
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
  router: { back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ target: "current" }),
}));

describe("workout date and time screen", () => {
  beforeEach(() => {
    (router.back as jest.Mock).mockClear();
    useAppStore.setState({
      ownerId: null,
      currentWorkout: {
        id: "current-workout",
        startedAt: new Date(2026, 6, 24, 18, 30).toISOString(),
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: false,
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

  test("defaults to the workout time and saves a user-selected clock time", async () => {
    const screen = await render(<WorkoutDateTimeScreen />);

    expect(screen.getByText("When did this workout happen?")).toBeTruthy();
    expect(screen.getByDisplayValue("18")).toBeTruthy();
    expect(screen.getByDisplayValue("30")).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Workout hour"), "09");
    await fireEvent.changeText(screen.getByLabelText("Workout minute"), "05");
    await fireEvent.press(screen.getByText("Confirm date & continue"));

    const savedDate = new Date(useAppStore.getState().currentWorkout.startedAt);
    expect(savedDate.getHours()).toBe(9);
    expect(savedDate.getMinutes()).toBe(5);
    expect(useAppStore.getState().currentWorkoutDateCustomized).toBe(true);
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
