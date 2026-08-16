import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { modelV02Additions } from "./model-v0.2-additions.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceModelPath = path.join(root, "assets/data/model-v0.1.json");
const sourceGuidelinesPath = path.join(
  root,
  "assets/data/session-guidelines-v0.1.json",
);
const outputModelPath = path.join(root, "assets/data/model-v0.2.json");
const outputGuidelinesPath = path.join(
  root,
  "assets/data/session-guidelines-v0.2.json",
);

const sourceModel = JSON.parse(await fs.readFile(sourceModelPath, "utf8"));
const sourceGuidelines = JSON.parse(
  await fs.readFile(sourceGuidelinesPath, "utf8"),
);

if (sourceModel.exercises.length !== 120) {
  throw new Error(
    `Expected 120 immutable v0.1 exercises, found ${sourceModel.exercises.length}.`,
  );
}
if (modelV02Additions.length !== 200) {
  throw new Error(
    `Expected 200 v0.2 additions, found ${modelV02Additions.length}.`,
  );
}

const additions = modelV02Additions.map((item, index) => ({
  exercise_id: `EX${String(121 + index).padStart(3, "0")}`,
  ...item,
}));
const model = {
  ...sourceModel,
  model_version: "0.2",
  exercises: [...sourceModel.exercises, ...additions],
};

const muscleIds = new Set(model.muscles.map((muscle) => muscle.muscle_id));
const ids = new Set();
const names = new Set();
for (const exercise of model.exercises) {
  const normalizedName = exercise.name.trim().toLowerCase();
  if (ids.has(exercise.exercise_id)) {
    throw new Error(`Duplicate exercise ID: ${exercise.exercise_id}`);
  }
  if (names.has(normalizedName)) {
    throw new Error(`Duplicate exercise name: ${exercise.name}`);
  }
  ids.add(exercise.exercise_id);
  names.add(normalizedName);

  const coefficientEntries = Object.entries(exercise.ect_per_working_set);
  if (coefficientEntries.length === 0) {
    throw new Error(`${exercise.exercise_id} has no ECT coefficients.`);
  }
  for (const [muscleId, coefficient] of coefficientEntries) {
    if (!muscleIds.has(muscleId)) {
      throw new Error(
        `${exercise.exercise_id} references unknown ${muscleId}.`,
      );
    }
    if (!Number.isInteger(coefficient) || coefficient < 1 || coefficient > 10) {
      throw new Error(
        `${exercise.exercise_id}/${muscleId} coefficient ${coefficient} is outside integer range 1-10.`,
      );
    }
  }
}

await fs.writeFile(
  outputModelPath,
  `${JSON.stringify(model, null, 2)}\n`,
  "utf8",
);
await fs.writeFile(
  outputGuidelinesPath,
  `${JSON.stringify(sourceGuidelines, null, 2)}\n`,
  "utf8",
);

console.log(
  `Built model ${model.model_version}: ${model.muscles.length} muscles, ` +
    `${model.exercises.length} exercises (${additions.length} additions).`,
);
