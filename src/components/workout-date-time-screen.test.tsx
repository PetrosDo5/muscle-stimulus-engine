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

describe("workout date screen", () => {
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

  test("keeps time out of the UI and confirms the selected date", async () => {
    const screen = await render(<WorkoutDateTimeScreen />);

    expect(screen.getByText("Choose the day")).toBeTruthy();
    expect(screen.queryByLabelText("Workout hour")).toBeNull();
    expect(screen.queryByLabelText("Workout minute")).toBeNull();

    await fireEvent.press(screen.getByText("Use this date"));

    const savedDate = new Date(useAppStore.getState().currentWorkout.startedAt);
    expect(savedDate.getHours()).toBe(18);
    expect(savedDate.getMinutes()).toBe(30);
    expect(useAppStore.getState().currentWorkoutDateCustomized).toBe(true);
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
