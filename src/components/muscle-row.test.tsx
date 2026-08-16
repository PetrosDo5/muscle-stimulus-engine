import { render } from "@testing-library/react-native";
import { MuscleRow } from "./muscle-row";

describe("<MuscleRow />", () => {
  test("shows the transparent current and target score", async () => {
    const screen = await render(
      <MuscleRow
        completion={{
          muscleId: "Chest_Mid",
          ect: 60,
          targetEct: 120,
          completionRatio: 0.5,
          displayRatio: 0.5,
          status: "under",
          contributions: [],
        }}
      />,
    );

    screen.getByText("Mid chest");
    screen.getByText("60 of 120 weekly stimulus");
    screen.getByText("50%");
    screen.getByText("Building");
  });
});
