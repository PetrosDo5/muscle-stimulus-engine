import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  describeExercise,
  descriptionPatternCount,
} from "./model-v0.4-descriptions.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceModelPath = path.join(root, "assets/data/model-v0.3.json");
const sourceGuidelinesPath = path.join(
  root,
  "assets/data/session-guidelines-v0.3.json",
);
const outputModelPath = path.join(root, "assets/data/model-v0.4.json");
const outputGuidelinesPath = path.join(
  root,
  "assets/data/session-guidelines-v0.4.json",
);

const sourceModel = JSON.parse(await fs.readFile(sourceModelPath, "utf8"));
const sourceGuidelines = JSON.parse(
  await fs.readFile(sourceGuidelinesPath, "utf8"),
);

if (
  sourceModel.model_version !== "0.3" ||
  sourceModel.exercises.length !== 320
) {
  throw new Error("Model v0.4 must be built from the complete v0.3 dataset.");
}

const exercises = sourceModel.exercises.map((exercise) => ({
  ...exercise,
  description: describeExercise(exercise),
}));
const model = { ...sourceModel, model_version: "0.4", exercises };

for (let index = 0; index < exercises.length; index += 1) {
  const previous = sourceModel.exercises[index];
  const current = exercises[index];
  if (
    current.exercise_id !== previous.exercise_id ||
    current.name !== previous.name ||
    current.category !== previous.category ||
    current.subcategory !== previous.subcategory ||
    JSON.stringify(current.ect_per_working_set) !==
      JSON.stringify(previous.ect_per_working_set)
  ) {
    throw new Error(
      `${previous.exercise_id} changed an immutable ID, taxonomy value, name, or ECT coefficient.`,
    );
  }
  if (
    current.description.length < 100 ||
    current.description.length > 520 ||
    !current.description.endsWith(".")
  ) {
    throw new Error(
      `${current.exercise_id} has an invalid ${current.description.length}-character description.`,
    );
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
  `Built model ${model.model_version}: ${exercises.length} described exercises across ${descriptionPatternCount} movement patterns.`,
);
