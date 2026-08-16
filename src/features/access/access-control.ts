import type { WorkoutSession } from "@/domain/model/types";
import { startOfCurrentWeek } from "@/domain/stimulus/calculate";

export const featureKeys = [
  "full_exercise_library",
  "workout_logging",
  "current_week_tracking",
  "full_history",
  "weekly_comparisons",
  "monthly_comparisons",
  "advanced_charts",
  "multiple_programs",
  "ai_recommendations",
  "data_export",
  "exercise_requests",
  "progress_tracking",
  "muscle_balance",
  "max_programs",
  "max_active_programs",
  "history_weeks_visible",
  "max_workouts_per_week",
] as const;

export type FeatureKey = (typeof featureKeys)[number];
export type PlanCode = "free" | "premium";
export type AccountRole = "user" | "admin";
export type AccessTier = "free" | "premium";

export type Entitlement = {
  enabled: boolean;
  limit: number | null;
  metadata: Record<string, unknown>;
};

export type AccessSnapshot = {
  role: AccountRole;
  plan: {
    id: string;
    code: PlanCode;
    name: string;
    description: string;
  };
  entitlements: Partial<Record<FeatureKey, Entitlement>>;
};

export type ExerciseAccess = {
  accessTier: AccessTier;
  isActive: boolean;
};

export type ExerciseAccessCatalog = Record<string, ExerciseAccess>;

const defaultEntitlements: AccessSnapshot["entitlements"] = {
  full_exercise_library: { enabled: false, limit: null, metadata: {} },
  workout_logging: { enabled: true, limit: null, metadata: {} },
  current_week_tracking: { enabled: true, limit: null, metadata: {} },
  full_history: { enabled: false, limit: null, metadata: {} },
  weekly_comparisons: { enabled: false, limit: null, metadata: {} },
  monthly_comparisons: { enabled: false, limit: null, metadata: {} },
  advanced_charts: { enabled: false, limit: null, metadata: {} },
  multiple_programs: { enabled: false, limit: null, metadata: {} },
  ai_recommendations: { enabled: false, limit: null, metadata: {} },
  data_export: { enabled: false, limit: null, metadata: {} },
  exercise_requests: { enabled: false, limit: null, metadata: {} },
  progress_tracking: { enabled: false, limit: null, metadata: {} },
  muscle_balance: { enabled: false, limit: null, metadata: {} },
  max_programs: { enabled: true, limit: 1, metadata: {} },
  max_active_programs: { enabled: true, limit: 1, metadata: {} },
  history_weeks_visible: { enabled: true, limit: 1, metadata: {} },
  max_workouts_per_week: { enabled: true, limit: null, metadata: {} },
};

export const defaultAccessSnapshot: AccessSnapshot = {
  role: "user",
  plan: {
    id: "free",
    code: "free",
    name: "Free",
    description:
      "Workout logging, selected exercises, current-week stimulus, and one training program.",
  },
  entitlements: defaultEntitlements,
};

export function createUnavailableExerciseAccessCatalog(
  exerciseIds: readonly string[],
): ExerciseAccessCatalog {
  return Object.fromEntries(
    exerciseIds.map((exerciseId) => [
      exerciseId,
      {
        accessTier: "premium",
        isActive: false,
      },
    ]),
  );
}

export function getCurrentPlan(access: AccessSnapshot) {
  return access.plan;
}

export function getUserEntitlements(access: AccessSnapshot) {
  return access.entitlements;
}

export function isAdmin(access: AccessSnapshot): boolean {
  return access.role === "admin";
}

export function canUseFeature(
  access: AccessSnapshot,
  featureKey: FeatureKey,
): boolean {
  return isAdmin(access) || access.entitlements[featureKey]?.enabled === true;
}

export function getFeatureLimit(
  access: AccessSnapshot,
  featureKey: FeatureKey,
): number | null {
  if (isAdmin(access)) return null;
  const entitlement = access.entitlements[featureKey];
  return entitlement?.enabled ? entitlement.limit : 0;
}

export function canUseExercise(
  access: AccessSnapshot,
  catalog: ExerciseAccessCatalog,
  exerciseId: string,
): boolean {
  const exerciseAccess = catalog[exerciseId];
  if (!exerciseAccess?.isActive) return false;
  if (isAdmin(access) || exerciseAccess.accessTier === "free") return true;
  return canUseFeature(access, "full_exercise_library");
}

export function visibleHistoryForAccess(
  access: AccessSnapshot,
  history: WorkoutSession[],
  now = new Date(),
): WorkoutSession[] {
  if (canUseFeature(access, "full_history")) return history;
  const weekStartDate = startOfCurrentWeek(now);
  const nextWeekStartDate = new Date(weekStartDate);
  nextWeekStartDate.setDate(nextWeekStartDate.getDate() + 7);
  const weekStart = weekStartDate.getTime();
  const nextWeekStart = nextWeekStartDate.getTime();
  return history.filter((workout) => {
    const startedAt = new Date(workout.startedAt).getTime();
    return startedAt >= weekStart && startedAt < nextWeekStart;
  });
}

export function isDateVisibleForAccess(
  access: AccessSnapshot,
  date: Date,
  now = new Date(),
): boolean {
  if (canUseFeature(access, "full_history")) return true;
  const weekStartDate = startOfCurrentWeek(now);
  const nextWeekStartDate = new Date(weekStartDate);
  nextWeekStartDate.setDate(nextWeekStartDate.getDate() + 7);
  const weekStart = weekStartDate.getTime();
  const nextWeekStart = nextWeekStartDate.getTime();
  const timestamp = date.getTime();
  return timestamp >= weekStart && timestamp < nextWeekStart;
}
