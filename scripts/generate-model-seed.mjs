import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const modelPath = path.join(root, "assets/data/model-v0.4.json");
const guidelinePath = path.join(
  root,
  "assets/data/session-guidelines-v0.4.json",
);
const outputPath = path.join(root, "supabase/seed.sql");
const migrationPath = path.join(
  root,
  "supabase/migrations/202608060003_model_v0_4_descriptions.sql",
);
const modelText = await fs.readFile(modelPath, "utf8");
const model = JSON.parse(modelText);
const guidelines = JSON.parse(await fs.readFile(guidelinePath, "utf8"));
const sourceHash = crypto.createHash("sha256").update(modelText).digest("hex");

const sqlText = (value) => `'${String(value).replaceAll("'", "''")}'`;
const sqlNumber = (value) => `${Number(value)}`;
const rows = (values) =>
  values.map((value) => `  (${value.join(", ")})`).join(",\n");
const output = [];

output.push(
  `-- Generated from assets/data/model-v${model.model_version}.json. Do not hand-edit coefficients.`,
  "begin;",
  "",
  "alter table public.exercises",
  "  add column if not exists subcategory text not null default 'General';",
  "",
  "alter table public.exercises",
  "  add column if not exists description text not null default '';",
  "",
  "create index if not exists exercises_taxonomy_idx",
  "  on public.exercises (model_version, category, subcategory);",
  "",
  `insert into public.model_versions (version, unit, full_direct_set_equivalent, rules, source_sha256)`,
  `values (${sqlText(model.model_version)}, ${sqlText(model.unit)}, ${sqlNumber(model.full_direct_set_equivalent)}, ${sqlText(JSON.stringify(model.rules))}::jsonb, ${sqlText(sourceHash)})`,
  "on conflict (version) do update set",
  "  unit = excluded.unit,",
  "  full_direct_set_equivalent = excluded.full_direct_set_equivalent,",
  "  rules = excluded.rules,",
  "  source_sha256 = excluded.source_sha256;",
  "",
);

output.push(
  "insert into public.muscles (model_version, id, name_gr, size_class, base_set_equiv_3_days)",
  "values",
  rows(
    model.muscles.map((muscle) => [
      sqlText(model.model_version),
      sqlText(muscle.muscle_id),
      sqlText(muscle.name_gr),
      sqlText(muscle.size_class),
      sqlNumber(muscle.base_set_equiv_3_days),
    ]),
  ),
  "on conflict (model_version, id) do update set",
  "  name_gr = excluded.name_gr,",
  "  size_class = excluded.size_class,",
  "  base_set_equiv_3_days = excluded.base_set_equiv_3_days;",
  "",
);

output.push(
  "insert into public.weekly_targets (model_version, muscle_id, training_days, target_ect)",
  "values",
  rows(
    model.muscles.flatMap((muscle) =>
      Object.entries(muscle.weekly_targets_ect).map(([day, target]) => [
        sqlText(model.model_version),
        sqlText(muscle.muscle_id),
        sqlNumber(day),
        sqlNumber(target),
      ]),
    ),
  ),
  "on conflict (model_version, muscle_id, training_days) do update set",
  "  target_ect = excluded.target_ect;",
  "",
);

output.push(
  "insert into public.muscle_session_guidelines (model_version, muscle_id, session_min_ect, session_soft_cap_ect)",
  "values",
  rows(
    guidelines.map((guideline) => [
      sqlText(model.model_version),
      sqlText(guideline.muscleId),
      sqlNumber(guideline.sessionMinEct),
      sqlNumber(guideline.sessionSoftCapEct),
    ]),
  ),
  "on conflict (model_version, muscle_id) do update set",
  "  session_min_ect = excluded.session_min_ect,",
  "  session_soft_cap_ect = excluded.session_soft_cap_ect;",
  "",
);

const categories = [
  ...new Set(model.exercises.map((exercise) => exercise.category)),
];
output.push(
  "insert into public.exercise_categories (model_version, name)",
  "values",
  rows(
    categories.map((category) => [
      sqlText(model.model_version),
      sqlText(category),
    ]),
  ),
  "on conflict (model_version, name) do nothing;",
  "",
);

output.push(
  "insert into public.exercises (model_version, id, name, category, subcategory, description, movement_pattern, equipment, confidence, notes)",
  "values",
  rows(
    model.exercises.map((exercise) => [
      sqlText(model.model_version),
      sqlText(exercise.exercise_id),
      sqlText(exercise.name),
      sqlText(exercise.category),
      sqlText(exercise.subcategory),
      sqlText(exercise.description),
      sqlText(exercise.movement_pattern),
      sqlText(exercise.equipment),
      sqlText(exercise.confidence),
      sqlText(exercise.notes),
    ]),
  ),
  "on conflict (model_version, id) do update set",
  "  name = excluded.name,",
  "  category = excluded.category,",
  "  subcategory = excluded.subcategory,",
  "  description = excluded.description,",
  "  movement_pattern = excluded.movement_pattern,",
  "  equipment = excluded.equipment,",
  "  confidence = excluded.confidence,",
  "  notes = excluded.notes;",
  "",
);

output.push(
  "insert into public.exercise_muscle_coefficients (model_version, exercise_id, muscle_id, ect_per_working_set)",
  "values",
  rows(
    model.exercises.flatMap((exercise) =>
      Object.entries(exercise.ect_per_working_set).map(
        ([muscleId, coefficient]) => [
          sqlText(model.model_version),
          sqlText(exercise.exercise_id),
          sqlText(muscleId),
          sqlNumber(coefficient),
        ],
      ),
    ),
  ),
  "on conflict (model_version, exercise_id, muscle_id) do update set",
  "  ect_per_working_set = excluded.ect_per_working_set;",
  "",
);

const seed = [...output, "commit;", ""].join("\n");
const migration = [
  ...output,
  `alter table public.user_settings alter column active_model_version set default ${sqlText(model.model_version)};`,
  "",
  "update public.user_settings",
  `set active_model_version = ${sqlText(model.model_version)}, updated_at = now()`,
  `where active_model_version in (${sqlText("0.1")}, ${sqlText("0.2")}, ${sqlText("0.3")});`,
  "",
  "commit;",
  "",
].join("\n");

await fs.writeFile(outputPath, seed, "utf8");
await fs.writeFile(migrationPath, migration, "utf8");
console.log(
  `Wrote ${outputPath} and ${migrationPath} from model ${model.model_version} ` +
    `(${sourceHash.slice(0, 12)}…).`,
);
