import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { taxonomyOrder } from "./model-v0.3-taxonomy.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const model = JSON.parse(
  await fs.readFile(path.join(root, "assets/data/model-v0.4.json"), "utf8"),
);
const guidelines = JSON.parse(
  await fs.readFile(
    path.join(root, "assets/data/session-guidelines-v0.4.json"),
    "utf8",
  ),
);
const previousModel = JSON.parse(
  await fs.readFile(path.join(root, "assets/data/model-v0.3.json"), "utf8"),
);

const errors = [];
const muscleIds = new Set();
const exerciseIds = new Set();
const exerciseNames = new Set();

if (model.model_version !== "0.4") errors.push("active model must be 0.4");
if (model.unit !== "ECT") errors.push("unit must be ECT");
if (model.full_direct_set_equivalent !== 10) {
  errors.push("full_direct_set_equivalent must be 10");
}
if (model.rules.weight_affects_ect || model.rules.reps_affect_ect) {
  errors.push("weight and reps must not affect ECT");
}
if (model.rules.warmup_sets_ect !== 0) {
  errors.push("warm-up sets must contribute 0 ECT");
}

for (const muscle of model.muscles) {
  if (muscleIds.has(muscle.muscle_id)) {
    errors.push(`duplicate muscle_id ${muscle.muscle_id}`);
  }
  muscleIds.add(muscle.muscle_id);
  for (const day of ["1", "2", "3", "4", "5", "6"]) {
    if (!(muscle.weekly_targets_ect[day] > 0)) {
      errors.push(`${muscle.muscle_id} has invalid ${day}-day target`);
    }
  }
}

for (const exercise of model.exercises) {
  if (exerciseIds.has(exercise.exercise_id)) {
    errors.push(`duplicate exercise_id ${exercise.exercise_id}`);
  }
  exerciseIds.add(exercise.exercise_id);
  const normalizedName = exercise.name.trim().toLowerCase();
  if (exerciseNames.has(normalizedName)) {
    errors.push(`duplicate exercise name ${exercise.name}`);
  }
  exerciseNames.add(normalizedName);
  if (
    typeof exercise.description !== "string" ||
    exercise.description.length < 100 ||
    exercise.description.length > 520 ||
    !exercise.description.endsWith(".")
  ) {
    errors.push(`${exercise.exercise_id} has an invalid description`);
  }
  if (!(exercise.category in taxonomyOrder)) {
    errors.push(
      `${exercise.exercise_id} has invalid category ${exercise.category}`,
    );
  } else if (!taxonomyOrder[exercise.category].includes(exercise.subcategory)) {
    errors.push(
      `${exercise.exercise_id} has invalid ${exercise.category} subcategory ${exercise.subcategory}`,
    );
  }
  if (exercise.category.includes("/")) {
    errors.push(`${exercise.exercise_id} still has a hybrid category`);
  }
  if (!["Moderate", "Low-Moderate", "Low"].includes(exercise.confidence)) {
    errors.push(`${exercise.exercise_id} has invalid confidence`);
  }
  if (Object.keys(exercise.ect_per_working_set).length === 0) {
    errors.push(`${exercise.exercise_id} has no coefficients`);
  }
  for (const [muscleId, coefficient] of Object.entries(
    exercise.ect_per_working_set,
  )) {
    if (!muscleIds.has(muscleId)) {
      errors.push(`${exercise.exercise_id} references ${muscleId}`);
    }
    if (!Number.isInteger(coefficient) || coefficient < 1 || coefficient > 10) {
      errors.push(
        `${exercise.exercise_id}/${muscleId} must be an integer from 1 to 10`,
      );
    }
  }
}

if (model.exercises.length !== 320) {
  errors.push(`expected 320 exercises, found ${model.exercises.length}`);
}
for (let index = 0; index < model.exercises.length; index += 1) {
  const expectedId = `EX${String(index + 1).padStart(3, "0")}`;
  if (model.exercises[index].exercise_id !== expectedId) {
    errors.push(
      `exercise ${index + 1} must have ID ${expectedId}, found ${model.exercises[index].exercise_id}`,
    );
  }
}
for (let index = 0; index < previousModel.exercises.length; index += 1) {
  const current = model.exercises[index];
  const previous = previousModel.exercises[index];
  const unchangedFields = [
    "exercise_id",
    "name",
    "category",
    "subcategory",
    "movement_pattern",
    "equipment",
    "confidence",
    "notes",
    "ect_per_working_set",
  ];
  if (
    unchangedFields.some(
      (field) =>
        JSON.stringify(current[field]) !== JSON.stringify(previous[field]),
    )
  ) {
    errors.push(
      `${previous.exercise_id} changed outside the v0.4 description field`,
    );
  }
}

for (const [category, subcategories] of Object.entries(taxonomyOrder)) {
  if (!model.exercises.some((exercise) => exercise.category === category)) {
    errors.push(`category ${category} has no exercises`);
  }
  for (const subcategory of subcategories) {
    if (
      !model.exercises.some(
        (exercise) =>
          exercise.category === category &&
          exercise.subcategory === subcategory,
      )
    ) {
      errors.push(`${category}/${subcategory} has no exercises`);
    }
  }
}

const guidelineIds = new Set(guidelines.map((item) => item.muscleId));
for (const muscleId of muscleIds) {
  if (!guidelineIds.has(muscleId)) {
    errors.push(`missing session guideline for ${muscleId}`);
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `Model ${model.model_version} valid: ${model.muscles.length} muscles, ` +
      `${model.exercises.length} exercises, ${guidelines.length} session guidelines, ` +
      `${model.exercises.reduce((count, exercise) => count + Object.keys(exercise.ect_per_working_set).length, 0)} coefficients.`,
  );
}
