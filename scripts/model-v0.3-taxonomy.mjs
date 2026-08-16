const CORE_CARRIES = new Set([
  "Suitcase Carry",
  "Front Rack Carry",
  "Zercher Carry",
  "Sandbag Bear-Hug Carry",
]);

const mainCategory = (exercise) => {
  const source = exercise.category;

  if (source.includes("Chest")) return "Chest";
  if (source === "Shoulders" || source === "Shoulders/Back") {
    return "Shoulders";
  }
  if (source === "Back/Shoulders") return "Back";
  if (source === "Back/Core") {
    return CORE_CARRIES.has(exercise.name) ? "Core" : "Back";
  }
  if (source === "Back") return "Back";
  if (source === "Arms" || source === "Forearms") return "Arms";
  if (source.startsWith("Legs")) return "Legs";
  if (source === "Calves") return "Calves";
  if (source === "Core") return "Core";

  throw new Error(
    `${exercise.exercise_id} has unsupported source category ${source}.`,
  );
};

const chestSubcategory = (exercise) => {
  const scores = exercise.ect_per_working_set;
  const name = exercise.name.toLowerCase();

  if (
    name.includes("reverse-grip") ||
    name.includes("guillotine") ||
    (scores.Chest_Upper ?? 0) > (scores.Chest_Mid ?? 0)
  ) {
    return "Upper Chest";
  }
  if ((scores.Chest_Lower ?? 0) > (scores.Chest_Mid ?? 0)) {
    return "Lower Chest";
  }
  return "Mid Chest";
};

const backSubcategory = (exercise) => {
  const name = exercise.name.toLowerCase();
  const pattern = exercise.movement_pattern.toLowerCase();
  const scores = exercise.ect_per_working_set;

  if (
    name.includes("shrug") ||
    name.includes("farmer carry") ||
    name.includes("overhead carry") ||
    name.includes("yoke carry") ||
    name.includes("y-raise")
  ) {
    return "Traps";
  }
  if (pattern.includes("spinal extension")) return "Lower Back";
  if (
    pattern.includes("horizontal pull") ||
    pattern.includes("scapular retraction") ||
    name.includes("row") ||
    name.includes("sled rope pull")
  ) {
    return (scores.Lats ?? 0) > (scores.Upper_Back ?? 0)
      ? "Lats"
      : "Upper Back";
  }
  return "Lats";
};

const shoulderSubcategory = (exercise) => {
  const name = exercise.name.toLowerCase();
  const scores = exercise.ect_per_working_set;

  if (
    (scores.Delts_Rear ?? 0) >= 8 ||
    name.includes("rear-delt") ||
    name.includes("face pull") ||
    name.includes("reverse pec deck") ||
    name.includes("band pull-apart")
  ) {
    return "Rear Delts";
  }
  if (
    (scores.Delts_Side ?? 0) >= 8 ||
    name.includes("lateral raise") ||
    name.includes("upright row") ||
    name.includes("lu raise")
  ) {
    return "Side Delts";
  }
  return "Front Delts";
};

const armSubcategory = (exercise) => {
  const scores = exercise.ect_per_working_set;
  if ((scores.Triceps ?? 0) >= 8) return "Triceps";
  if (
    exercise.category === "Forearms" ||
    ((scores.Brachialis_Forearms ?? 0) >= 9 &&
      (scores.Brachialis_Forearms ?? 0) > (scores.Biceps ?? 0))
  ) {
    return "Forearms";
  }
  return "Biceps";
};

const legSubcategory = (exercise) => {
  const name = exercise.name.toLowerCase();
  const pattern = exercise.movement_pattern.toLowerCase();

  if (name.includes("sled") || name.includes("prowler")) return "Sleds";
  if (
    name.includes("deadlift") ||
    name.includes("romanian") ||
    name.includes("rack pull") ||
    name.includes("block pull") ||
    name.includes("good morning") ||
    name.includes("kettlebell swing") ||
    name.includes("pull-through") ||
    pattern.includes("hip hinge")
  ) {
    return "Deadlifts & Hinges";
  }
  if (
    pattern.includes("knee flexion") ||
    name.includes("leg curl") ||
    name.includes("hamstring curl") ||
    name.includes("glute-ham") ||
    name.includes("razor curl")
  ) {
    return "Hamstrings";
  }
  if (
    name.includes("leg extension") ||
    name.includes("sissy squat") ||
    name.includes("reverse nordic") ||
    name.includes("spanish squat")
  ) {
    return "Quads";
  }
  if (
    pattern.includes("hip extension") ||
    pattern.includes("hip abduction") ||
    pattern.includes("hip adduction") ||
    name.includes("hip thrust") ||
    name.includes("glute bridge") ||
    name.includes("frog pump") ||
    name.includes("kickback") ||
    name.includes("copenhagen")
  ) {
    return "Glutes & Hips";
  }
  return "Squats & Lunges";
};

const calfSubcategory = (exercise) =>
  (exercise.ect_per_working_set.Calves_Soleus ?? 0) >
  (exercise.ect_per_working_set.Calves_Gastroc ?? 0)
    ? "Bent-Knee Calves"
    : "Straight-Knee Calves";

const coreSubcategory = (exercise) => {
  const name = exercise.name.toLowerCase();
  const pattern = exercise.movement_pattern.toLowerCase();
  if (name.includes("carry")) return "Loaded Carries";
  if (
    pattern.includes("spinal flexion") ||
    pattern.includes("posterior pelvic tilt") ||
    name.includes("sit-up") ||
    name.includes("leg raise") ||
    name.includes("knee raise") ||
    name.includes("toes-to-bar") ||
    name.includes("crunch")
  ) {
    return "Crunches & Raises";
  }
  return "Core Stability";
};

export const classifyExercise = (exercise) => {
  const category = mainCategory(exercise);
  const subcategory =
    category === "Chest"
      ? chestSubcategory(exercise)
      : category === "Back"
        ? backSubcategory(exercise)
        : category === "Shoulders"
          ? shoulderSubcategory(exercise)
          : category === "Arms"
            ? armSubcategory(exercise)
            : category === "Legs"
              ? legSubcategory(exercise)
              : category === "Calves"
                ? calfSubcategory(exercise)
                : coreSubcategory(exercise);

  return { category, subcategory };
};

export const taxonomyOrder = {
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
