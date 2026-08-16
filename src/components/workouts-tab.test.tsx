import { render } from "@testing-library/react-native";
import WorkoutsTab from "@/app/(tabs)/workouts";
import { useAppStore } from "@/state/app-store";

jest.mock("@react-native-async-storage/async-storage", () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));

describe("workouts tab", () => {
  beforeEach(() => {
    useAppStore.setState({ history: [], editingWorkout: null });
  });

  test("shows workout history as a bottom tab without a back button", async () => {
    const screen = await render(<WorkoutsTab />);

    expect(screen.getByText("This week stays visible.")).toBeTruthy();
    expect(screen.queryByText("← Back")).toBeNull();
  });
});
