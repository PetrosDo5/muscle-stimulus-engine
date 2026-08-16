import type { TrainingDays } from "@/domain/model/types";

type ExerciseSlot = {
  candidates: readonly string[];
  prescribedSets: number;
};

type StarterDayBlueprint = {
  name: string;
  focus: string;
  slots: readonly ExerciseSlot[];
};

export type StarterProgramExercise = {
  exerciseId: string;
  prescribedSets: number;
  notes: string;
};

export type StarterProgramDay = {
  name: string;
  focus: string;
  exercises: StarterProgramExercise[];
};

export type StarterProgramTemplate = {
  name: string;
  daysPerWeek: TrainingDays;
  description: string;
  days: StarterProgramDay[];
};

const slot = (
  prescribedSets: number,
  ...candidates: string[]
): ExerciseSlot => ({ candidates, prescribedSets });

// Candidate order favors movements that are easy to learn. The next available
// movement is used when the first option is inactive or belongs to another plan.
const chestPress = slot(3, "EX003", "EX002", "EX001");
const chestPressAlt = slot(3, "EX002", "EX003", "EX001");
const inclinePress = slot(3, "EX006", "EX005", "EX003", "EX002");
const verticalPull = slot(3, "EX025", "EX021", "EX020", "EX023");
const verticalPullAlt = slot(3, "EX021", "EX025", "EX020", "EX023");
const row = slot(3, "EX032", "EX030", "EX028");
const rowAlt = slot(3, "EX030", "EX032", "EX028");
const shoulderPress = slot(3, "EX048", "EX047", "EX045");
const lateralRaise = slot(2, "EX050", "EX051");
const rearDelts = slot(2, "EX039", "EX038");
const biceps = slot(2, "EX059", "EX057", "EX065");
const bicepsAlt = slot(2, "EX065", "EX059", "EX057");
const triceps = slot(2, "EX067", "EX069");
const tricepsAlt = slot(3, "EX069", "EX067");
const squatMachine = slot(3, "EX083", "EX221", "EX077", "EX079");
const squatAlt = slot(3, "EX077", "EX221", "EX083", "EX079");
const hinge = slot(3, "EX264", "EX091", "EX095", "EX093");
const hingeAlt = slot(3, "EX095", "EX091", "EX264", "EX093");
const legCurl = slot(2, "EX101", "EX102");
const legCurlAlt = slot(3, "EX102", "EX101");
const legExtension = slot(2, "EX085");
const glutes = slot(3, "EX105", "EX096", "EX095", "EX091");
const calves = slot(3, "EX109", "EX111", "EX110");
const calvesAlt = slot(3, "EX110", "EX111", "EX109");
const core = slot(2, "EX118", "EX113", "EX115");
const coreAlt = slot(2, "EX113", "EX118", "EX115");
const traps = slot(2, "EX042", "EX041", "EX038");

const blueprints: Record<
  TrainingDays,
  {
    name: string;
    description: string;
    days: readonly StarterDayBlueprint[];
  }
> = {
  1: {
    name: "1-Day Full Body Starter",
    description:
      "One balanced full-body session with the main movement patterns covered in a manageable order.",
    days: [
      {
        name: "Full Body Essentials",
        focus: "A complete weekly session with simple, repeatable movements.",
        slots: [
          squatMachine,
          chestPress,
          verticalPullAlt,
          row,
          { ...legCurl, prescribedSets: 2 },
          lateralRaise,
          core,
        ],
      },
    ],
  },
  2: {
    name: "2-Day Full Body Starter",
    description:
      "Two different full-body sessions so the same day is not repeated twice each week.",
    days: [
      {
        name: "Full Body A",
        focus: "Knee-dominant lower body, horizontal push, and vertical pull.",
        slots: [
          squatMachine,
          chestPress,
          verticalPull,
          legCurl,
          lateralRaise,
          core,
        ],
      },
      {
        name: "Full Body B",
        focus: "Hip-dominant lower body, upper-back work, and a second press.",
        slots: [hinge, chestPressAlt, row, glutes, shoulderPress, biceps],
      },
    ],
  },
  3: {
    name: "3-Day Balanced Starter",
    description:
      "One broad upper day, one lower day, and one full-body day distribute the week without making any session too specialized.",
    days: [
      {
        name: "Upper Essentials",
        focus:
          "A complete upper-body day because it is the week's main upper session.",
        slots: [
          chestPress,
          verticalPull,
          row,
          shoulderPress,
          lateralRaise,
          biceps,
          triceps,
        ],
      },
      {
        name: "Lower Essentials",
        focus: "Quads, hamstrings, glutes, calves, and trunk stability.",
        slots: [squatMachine, hinge, legCurl, legExtension, calves, core],
      },
      {
        name: "Full Body",
        focus:
          "A second weekly touch for the main muscle groups with different movements.",
        slots: [squatAlt, chestPressAlt, rowAlt, glutes, rearDelts, coreAlt],
      },
    ],
  },
  4: {
    name: "4-Day Upper / Lower Starter",
    description:
      "Two upper and two lower days use A/B variations instead of repeating the same workout.",
    days: [
      {
        name: "Upper A",
        focus: "Horizontal press and row with a simple lat and arm finish.",
        slots: [chestPress, row, verticalPull, lateralRaise, triceps],
      },
      {
        name: "Lower A",
        focus: "Knee-dominant lower body with hamstrings, calves, and core.",
        slots: [squatMachine, hinge, legCurlAlt, calves, core],
      },
      {
        name: "Upper B",
        focus: "Incline and overhead pressing with different back work.",
        slots: [
          inclinePress,
          verticalPullAlt,
          rowAlt,
          shoulderPress,
          rearDelts,
          biceps,
        ],
      },
      {
        name: "Lower B",
        focus: "A second lower session led by hip and glute work.",
        slots: [hingeAlt, squatAlt, glutes, legExtension, calvesAlt],
      },
    ],
  },
  5: {
    name: "5-Day Balanced Split Starter",
    description:
      "The upper day is shorter and more balanced because separate Push and Pull days add the specialized work later in the week.",
    days: [
      {
        name: "Upper Balance",
        focus:
          "A concise upper-body base; shoulders and arms get more work on Push and Pull.",
        slots: [chestPress, row, verticalPull, lateralRaise, biceps, triceps],
      },
      {
        name: "Lower A",
        focus: "Knee-dominant lower body with hamstrings and calves.",
        slots: [squatMachine, hinge, legCurl, legExtension, calves],
      },
      {
        name: "Push",
        focus: "Chest, front and side shoulders, and triceps.",
        slots: [inclinePress, shoulderPress, lateralRaise, tricepsAlt],
      },
      {
        name: "Pull",
        focus: "Lats, upper back, rear shoulders, and biceps.",
        slots: [
          verticalPullAlt,
          rowAlt,
          rearDelts,
          { ...bicepsAlt, prescribedSets: 3 },
        ],
      },
      {
        name: "Lower B",
        focus: "Hip-dominant lower body with a second squat pattern and core.",
        slots: [hingeAlt, squatAlt, glutes, legCurlAlt, calvesAlt, core],
      },
    ],
  },
  6: {
    name: "6-Day Push / Pull / Legs Starter",
    description:
      "Two different Push, Pull, and Legs cycles keep sessions focused without cloning the first half of the week.",
    days: [
      {
        name: "Push A",
        focus: "Chest-led pressing with side shoulders and triceps.",
        slots: [chestPress, inclinePress, lateralRaise, triceps],
      },
      {
        name: "Pull A",
        focus: "Lat-led pulling with upper back, rear shoulders, and biceps.",
        slots: [verticalPull, row, rearDelts, biceps],
      },
      {
        name: "Legs A",
        focus: "Knee-dominant legs with hamstrings, calves, and core.",
        slots: [squatMachine, legCurl, legExtension, calves, core],
      },
      {
        name: "Push B",
        focus: "A different press order with more shoulder emphasis.",
        slots: [chestPressAlt, shoulderPress, lateralRaise, tricepsAlt],
      },
      {
        name: "Pull B",
        focus: "Row-led pulling with a different vertical pull and arm finish.",
        slots: [rowAlt, verticalPullAlt, traps, rearDelts, bicepsAlt],
      },
      {
        name: "Legs B",
        focus:
          "Hip-dominant legs with glutes, a second squat pattern, and calves.",
        slots: [hingeAlt, glutes, squatAlt, legCurlAlt, calvesAlt, coreAlt],
      },
    ],
  },
};

function resolveDay(
  blueprint: StarterDayBlueprint,
  isExerciseAvailable: (exerciseId: string) => boolean,
): StarterProgramDay {
  const selected = new Set<string>();
  const exercises: StarterProgramExercise[] = [];

  for (const exerciseSlot of blueprint.slots) {
    const exerciseId = exerciseSlot.candidates.find(
      (candidate) => !selected.has(candidate) && isExerciseAvailable(candidate),
    );
    if (!exerciseId) continue;
    selected.add(exerciseId);
    exercises.push({
      exerciseId,
      prescribedSets: exerciseSlot.prescribedSets,
      notes: "",
    });
  }

  return {
    name: blueprint.name,
    focus: blueprint.focus,
    exercises,
  };
}

export function buildStarterProgram(
  daysPerWeek: TrainingDays,
  isExerciseAvailable: (exerciseId: string) => boolean = () => true,
): StarterProgramTemplate {
  const blueprint = blueprints[daysPerWeek];
  return {
    name: blueprint.name,
    daysPerWeek,
    description: blueprint.description,
    days: blueprint.days.map((day) => resolveDay(day, isExerciseAvailable)),
  };
}
