import { render } from "@testing-library/react-native";
import ProgressScreen from "@/app/(tabs)/progress";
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
    progress_tracking: { enabled: true, limit: null, metadata: {} },
    weekly_comparisons: { enabled: true, limit: null, metadata: {} },
    monthly_comparisons: { enabled: true, limit: null, metadata: {} },
    advanced_charts: { enabled: true, limit: null, metadata: {} },
    muscle_balance: { enabled: true, limit: null, metadata: {} },
    full_history: { enabled: true, limit: null, metadata: {} },
  },
};

describe("progress plan gates", () => {
  beforeEach(() => {
    useAppStore.setState({ history: [] });
  });

  test("keeps long-term analytics locked on Free", async () => {
    useAppStore.setState({ access: defaultAccessSnapshot });
    const screen = await render(<ProgressScreen />);

    expect(
      screen.getByText("See what your training is doing over time."),
    ).toBeTruthy();
    expect(screen.queryByText("This week vs last week")).toBeNull();
    expect(screen.queryByText("This month vs last month")).toBeNull();
  });

  test("shows every advertised live analytics section on Premium", async () => {
    useAppStore.setState({ access: premiumAccess });
    const screen = await render(<ProgressScreen />);

    expect(screen.getByText("This week vs last week")).toBeTruthy();
    expect(screen.getByText("Month to date")).toBeTruthy();
    expect(screen.getByText("Working sets by week")).toBeTruthy();
    expect(screen.getByText("Muscle target coverage")).toBeTruthy();
    expect(screen.getByText("Personal records")).toBeTruthy();
  });
});
