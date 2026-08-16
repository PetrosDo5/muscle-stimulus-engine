import { stimulusModel } from "./registry";
import { getExerciseShortDescription } from "./descriptions";
import { exerciseCategoryOrder, exerciseSubcategoryOrder } from "./taxonomy";

describe("exercise taxonomy", () => {
  it("places all 320 exercises in one supported category and subcategory", () => {
    expect(stimulusModel.exercises).toHaveLength(320);

    for (const exercise of stimulusModel.exercises) {
      expect(exercise.category).not.toContain("/");
      expect(exerciseCategoryOrder).toContain(exercise.category);
      expect(exerciseSubcategoryOrder[exercise.category]).toContain(
        exercise.subcategory,
      );
      expect(exercise.description.length).toBeGreaterThanOrEqual(100);
      expect(exercise.description).toMatch(/\.$/);
    }
  });

  it("gives every exercise a practical, unique description", () => {
    const descriptions = stimulusModel.exercises.map(
      (exercise) => exercise.description,
    );

    expect(new Set(descriptions).size).toBe(320);
    expect(descriptions.every((description) => description.length <= 520)).toBe(
      true,
    );
  });

  it("derives a readable short description for every picker card", () => {
    for (const exercise of stimulusModel.exercises) {
      const summary = getExerciseShortDescription(exercise.description);
      expect(summary.length).toBeGreaterThan(45);
      expect(summary.length).toBeLessThanOrEqual(210);
      expect(summary).not.toContain(`${exercise.name} is`);
    }
  });

  it("uses the intended shoulder and back subdivisions", () => {
    const shoulderSubcategories = new Set(
      stimulusModel.exercises
        .filter((exercise) => exercise.category === "Shoulders")
        .map((exercise) => exercise.subcategory),
    );
    const backSubcategories = new Set(
      stimulusModel.exercises
        .filter((exercise) => exercise.category === "Back")
        .map((exercise) => exercise.subcategory),
    );

    expect(shoulderSubcategories).toEqual(
      new Set(["Front Delts", "Side Delts", "Rear Delts"]),
    );
    expect(backSubcategories).toEqual(
      new Set(["Lats", "Upper Back", "Traps", "Lower Back"]),
    );
  });

  it("keeps chest presses in Chest while preserving their stimulus", () => {
    const closeGripBench = stimulusModel.exercises.find(
      (exercise) => exercise.name === "Close-Grip Bench Press",
    );

    expect(closeGripBench).toMatchObject({
      category: "Chest",
      subcategory: "Mid Chest",
      ect_per_working_set: { Triceps: 10, Chest_Mid: 6, Delts_Front: 4 },
    });
  });
});
