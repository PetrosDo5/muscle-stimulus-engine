import { fireEvent, render } from "@testing-library/react-native";
import { router } from "expo-router";
import HomeScreen from "@/app/(tabs)/home";
import { useAppStore } from "@/state/app-store";

jest.mock("@react-native-async-storage/async-storage", () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("expo-router", () => ({
  router: { push: jest.fn() },
}));

describe("simplified home screen", () => {
  beforeEach(() => {
    (router.push as jest.Mock).mockClear();
    useAppStore.setState({
      currentWorkout: {
        id: "current-workout",
        startedAt: new Date().toISOString(),
        completedAt: null,
        modelVersion: "0.4",
        exercises: [],
      },
      currentWorkoutDateCustomized: false,
      history: [],
    });
  });

  test("puts one-tap workout start first and removes duplicate dashboard sections", async () => {
    const screen = await render(<HomeScreen />);

    expect(screen.getByText("Ready to train?")).toBeTruthy();
    expect(screen.getByText("Start today's workout")).toBeTruthy();
    expect(screen.queryByText("Lowest weekly coverage")).toBeNull();
    expect(screen.queryByText("Workout workspace")).toBeNull();

    await fireEvent.press(screen.getByTestId("quick-start-workout"));

    expect(useAppStore.getState().currentWorkoutDateCustomized).toBe(true);
    expect(router.push).toHaveBeenCalledWith("/(tabs)/workout");
  });
});
