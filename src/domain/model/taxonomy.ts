export const exerciseCategoryOrder = [
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
  "Calves",
  "Core",
] as const;

export const exerciseSubcategoryOrder: Record<string, readonly string[]> = {
  Chest: ["Upper Chest", "Mid Chest", "Lower Chest"],
  Back: ["Lats", "Upper Back", "Traps", "Lower Back"],
  Shoulders: ["Front Delts", "Side Delts", "Rear Delts"],
  Arms: ["Biceps", "Triceps", "Forearms"],
  Legs: [
    "Squats & Lunges",
    "Deadlifts & Hinges",
    "Quads",
    "Hamstrings",
    "Glutes & Hips",
    "Sleds",
  ],
  Calves: ["Straight-Knee Calves", "Bent-Knee Calves"],
  Core: ["Crunches & Raises", "Core Stability", "Loaded Carries"],
};
