import { exercisesById } from "@/domain/model/registry";
import type { TrainingDays } from "@/domain/model/types";
import { buildStarterProgram } from "./starter-programs";

describe("starter programs", () => {
  test.each([1, 2, 3, 4, 5, 6] as TrainingDays[])(
    "builds a valid %i-day template from model exercises",
    (daysPerWeek) => {
      const template = buildStarterProgram(daysPerWeek);

      expect(template.days).toHaveLength(daysPerWeek);
      expect(new Set(template.days.map((day) => day.name)).size).toBe(
        daysPerWeek,
      );
      for (const day of template.days) {
        expect(day.exercises.length).toBeGreaterThanOrEqual(4);
        expect(day.exercises.length).toBeLessThanOrEqual(7);
        expect(new Set(day.exercises.map((item) => item.exerciseId)).size).toBe(
          day.exercises.length,
        );
        for (const item of day.exercises) {
          expect(exercisesById.has(item.exerciseId)).toBe(true);
          expect(item.prescribedSets).toBeGreaterThanOrEqual(2);
          expect(item.prescribedSets).toBeLessThanOrEqual(3);
        }
      }
    },
  );

  test("changes the upper-body structure with training frequency", () => {
    const threeDayUpper = buildStarterProgram(3).days[0]!;
    const fourDayUpper = buildStarterProgram(4).days[0]!;
    const fiveDayUpper = buildStarterProgram(5).days[0]!;

    expect(threeDayUpper.name).toBe("Upper Essentials");
    expect(fourDayUpper.name).toBe("Upper A");
    expect(fiveDayUpper.name).toBe("Upper Balance");
    expect(threeDayUpper.exercises.map((item) => item.exerciseId)).not.toEqual(
      fourDayUpper.exercises.map((item) => item.exerciseId),
    );
    expect(fiveDayUpper.focus).toContain("Push and Pull");
  });

  test("uses an available fallback and never repeats it within a day", () => {
    const available = new Set(["EX002", "EX020", "EX028", "EX050", "EX057"]);
    const firstDay = buildStarterProgram(3, (id) => available.has(id)).days[0]!;

    expect(firstDay.exercises.map((item) => item.exerciseId)).toEqual([
      "EX002",
      "EX020",
      "EX028",
      "EX050",
      "EX057",
    ]);
  });
});
