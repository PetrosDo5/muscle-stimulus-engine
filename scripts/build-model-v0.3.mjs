import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { classifyExercise, taxonomyOrder } from "./model-v0.3-taxonomy.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceModelPath = path.join(root, "assets/data/model-v0.2.json");
const sourceGuidelinesPath = path.join(
  root,
  "assets/data/session-guidelines-v0.2.json",
);
const outputModelPath = path.join(root, "assets/data/model-v0.3.json");
const outputGuidelinesPath = path.join(
  root,
  "assets/data/session-guidelines-v0.3.json",
);

const sourceModel = JSON.parse(await fs.readFile(sourceModelPath, "utf8"));
const sourceGuidelines = JSON.parse(
  await fs.readFile(sourceGuidelinesPath, "utf8"),
);

if (
  sourceModel.model_version !== "0.2" ||
  sourceModel.exercises.length !== 320
) {
  throw new Error("Model v0.3 must be built from the complete v0.2 dataset.");
}

const exercises = sourceModel.exercises.map((exercise) => ({
  ...exercise,
  ...classifyExercise(exercise),
}));
const model = {
  ...sourceModel,
  model_version: "0.3",
  exercises,
};

const categoryCounts = Object.fromEntries(
  Object.keys(taxonomyOrder).map((category) => [category, 0]),
);
const subcategoryCounts = new Map();
for (const exercise of exercises) {
  if (!(exercise.category in taxonomyOrder)) {
    throw new Error(
      `${exercise.exercise_id} has unsupported category ${exercise.category}.`,
    );
  }
  if (!taxonomyOrder[exercise.category].includes(exercise.subcategory)) {
    throw new Error(
      `${exercise.exercise_id} has unsupported ${exercise.category} subcategory ${exercise.subcategory}.`,
    );
  }
  categoryCounts[exercise.category] += 1;
  const key = `${exercise.category}/${exercise.subcategory}`;
  subcategoryCounts.set(key, (subcategoryCounts.get(key) ?? 0) + 1);
}

for (const [category, count] of Object.entries(categoryCounts)) {
  if (count === 0) throw new Error(`${category} has no exercises.`);
}
for (const [category, subcategories] of Object.entries(taxonomyOrder)) {
  for (const subcategory of subcategories) {
    if (!subcategoryCounts.has(`${category}/${subcategory}`)) {
      throw new Error(`${category}/${subcategory} has no exercises.`);
    }
  }
}

for (let index = 0; index < exercises.length; index += 1) {
  const previous = sourceModel.exercises[index];
  const current = exercises[index];
  if (
    current.exercise_id !== previous.exercise_id ||
    current.name !== previous.name ||
    JSON.stringify(current.ect_per_working_set) !==
      JSON.stringify(previous.ect_per_working_set)
  ) {
    throw new Error(
      `${previous.exercise_id} changed an immutable ID, name, or ECT coefficient.`,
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
  `Built model ${model.model_version}: ${exercises.length} exercises.`,
);
for (const [category, count] of Object.entries(categoryCounts)) {
  const breakdown = taxonomyOrder[category]
    .map(
      (subcategory) =>
        `${subcategory}=${subcategoryCounts.get(`${category}/${subcategory}`)}`,
    )
    .join(", ");
  console.log(`  ${category}: ${count} (${breakdown})`);
}
