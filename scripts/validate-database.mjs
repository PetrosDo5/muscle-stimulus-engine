import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDirectory = path.join(root, "supabase/migrations");
const migrationFiles = (await fs.readdir(migrationsDirectory))
  .filter((file) => file.endsWith(".sql"))
  .sort();
const migration = (
  await Promise.all(
    migrationFiles.map((file) =>
      fs.readFile(path.join(migrationsDirectory, file), "utf8"),
    ),
  )
).join("\n");
const seed = await fs.readFile(path.join(root, "supabase/seed.sql"), "utf8");
const model = JSON.parse(
  await fs.readFile(path.join(root, "assets/data/model-v0.4.json"), "utf8"),
);

const requiredTables = [
  "model_versions",
  "muscles",
  "weekly_targets",
  "muscle_session_guidelines",
  "exercise_categories",
  "exercises",
  "exercise_muscle_coefficients",
  "profiles",
  "user_settings",
  "workout_plans",
  "plan_days",
  "plan_day_exercises",
  "workouts",
  "workout_exercises",
  "sets",
  "favorite_exercises",
  "plans",
  "plan_entitlements",
  "exercise_requests",
];
const userOwnedTables = [
  "profiles",
  "user_settings",
  "workout_plans",
  "plan_days",
  "plan_day_exercises",
  "workouts",
  "workout_exercises",
  "sets",
  "favorite_exercises",
  "exercise_requests",
];
const requiredViews = [
  "workout_muscle_contributions",
  "workout_muscle_results",
  "progress_history",
  "personal_records",
  "weekly_muscle_progress",
];
const errors = [];

for (const table of requiredTables) {
  if (!migration.includes(`create table public.${table}`)) {
    errors.push(`missing table ${table}`);
  }
}
for (const table of userOwnedTables) {
  if (
    !migration.includes(`alter table public.${table} enable row level security`)
  ) {
    errors.push(`RLS is not enabled on ${table}`);
  }
}
for (const view of requiredViews) {
  if (!migration.includes(`view public.${view}`)) {
    errors.push(`missing view ${view}`);
  }
}
if (!migration.includes("on storage.objects")) {
  errors.push("storage object policies are missing");
}
if (
  !migration.includes("profiles_username_unique") ||
  !migration.includes("function public.save_workout")
) {
  errors.push("multi-user account or transactional workout sync is missing");
}
const entitlementRequirements = [
  "create table public.plans",
  "create table public.plan_entitlements",
  "create table private.user_subscriptions",
  "create table private.admin_audit_log",
  "function public.get_my_access",
  "function private.can_view_workout",
  "function private.can_use_exercise",
  "function private.can_activate_program",
  "function private.can_create_program",
  "function public.create_workout_program",
  "function public.create_workout_program_from_template",
  "function public.admin_assign_user_plan",
  "function public.admin_update_exercise_access",
  "function public.admin_update_plan_entitlement",
  "function public.admin_list_audit_log",
  "function public.admin_save_exercise_model_draft",
  "create table private.exercise_model_drafts",
  'drop policy if exists "Users manage own workouts"',
  "workout_exercises_enforce_access",
  "workout_plans_enforce_active_limit",
  "workout_plans_enforce_total_limit",
  "plan_entitlements_prevent_unsupported",
  "revoke insert on public.exercise_requests from authenticated",
];
for (const requirement of entitlementRequirements) {
  if (!migration.includes(requirement)) {
    errors.push(`subscription authorization is missing ${requirement}`);
  }
}
if (
  !migration.includes("access_tier text not null default 'premium'") ||
  !migration.includes("'exercise_requests', false") ||
  !migration.includes("private.is_admin()")
) {
  errors.push(
    "exercise access, retired request state, or admin authorization is incomplete",
  );
}
if (
  !migration.includes("add column if not exists subcategory") ||
  !migration.includes("add column if not exists description") ||
  !seed.includes("category, subcategory, description, movement_pattern")
) {
  errors.push("exercise taxonomy or description migration/seed is missing");
}
if (
  !migration.includes("s.is_completed") ||
  !migration.includes("not s.is_warmup")
) {
  errors.push("computed views do not exclude incomplete warm-up sets");
}
for (const muscle of model.muscles) {
  if (!seed.includes(`'${muscle.muscle_id}'`)) {
    errors.push(`seed is missing muscle ${muscle.muscle_id}`);
  }
}
for (const exercise of model.exercises) {
  if (!seed.includes(`'${exercise.exercise_id}'`)) {
    errors.push(`seed is missing exercise ${exercise.exercise_id}`);
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `Database contract valid: ${requiredTables.length} tables, ` +
      `${requiredViews.length} computed views, ${migrationFiles.length} migrations, ` +
      "RLS, user accounts, programs, export entitlement, admin audit/model drafts, transactional workout sync, storage policies, and full model seed.",
  );
}
