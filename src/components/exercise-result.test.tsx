import { fireEvent, render } from "@testing-library/react-native";
import { stimulusModel } from "@/domain/model/registry";
import { ExerciseResult } from "@/app/exercise-picker";

jest.mock("expo-router", () => ({
  router: { back: jest.fn(), push: jest.fn() },
}));
jest.mock("@/state/app-store", () => ({ useAppStore: jest.fn() }));

describe("exercise picker card", () => {
  it("shows a short explanation and opens the full details", async () => {
    const exercise = stimulusModel.exercises[0]!;
    const onOpen = jest.fn();
    const screen = await render(
      <ExerciseResult
        exercise={exercise}
        favorite={false}
        onFavorite={jest.fn()}
        onOpen={onOpen}
      />,
    );

    expect(screen.getByText("View details →")).toBeTruthy();
    expect(
      screen.getByText(/Lie on a flat bench with your eyes under the bar/),
    ).toBeTruthy();

    fireEvent.press(screen.getByText(exercise.name));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
