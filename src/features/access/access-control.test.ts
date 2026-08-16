import type { WorkoutSession } from "@/domain/model/types";
import {
  canUseExercise,
  canUseFeature,
  defaultAccessSnapshot,
  getFeatureLimit,
  isAdmin,
  visibleHistoryForAccess,
  type AccessSnapshot,
} from "./access-control";

const premiumAccess: AccessSnapshot = {
  ...defaultAccessSnapshot,
  plan: {
    id: "premium",
    code: "premium",
    name: "Premium",
    description: "Full access",
  },
  entitlements: {
    ...defaultAccessSnapshot.entitlements,
    full_exercise_library: { enabled: true, limit: null, metadata: {} },
    full_history: { enabled: true, limit: null, metadata: {} },
    max_programs: { enabled: true, limit: null, metadata: {} },
    max_active_programs: { enabled: true, limit: null, metadata: {} },
  },
};

function workout(id: string, startedAt: string): WorkoutSession {
  return {
    id,
    startedAt,
    completedAt: startedAt,
    modelVersion: "0.4",
    exercises: [],
  };
}

describe("central plan entitlements", () => {
  test("keeps Premium exercises locked for Free and available for Premium", () => {
    const catalog = {
      EX001: { accessTier: "free" as const, isActive: true },
      EX003: { accessTier: "premium" as const, isActive: true },
    };

    expect(canUseExercise(defaultAccessSnapshot, catalog, "EX001")).toBe(true);
    expect(canUseExercise(defaultAccessSnapshot, catalog, "EX003")).toBe(false);
    expect(canUseExercise(premiumAccess, catalog, "EX003")).toBe(true);

    catalog.EX003 = { accessTier: "premium", isActive: false };
    expect(canUseExercise(premiumAccess, catalog, "EX003")).toBe(false);
  });

  test("shows only the current ISO-style Monday week to Free without deleting input", () => {
    const history = [
      workout("current", "2026-08-05T12:00:00.000Z"),
      workout("older", "2026-07-24T12:00:00.000Z"),
    ];
    const now = new Date("2026-08-06T12:00:00.000Z");

    expect(
      visibleHistoryForAccess(defaultAccessSnapshot, history, now).map(
        (item) => item.id,
      ),
    ).toEqual(["current"]);
    expect(visibleHistoryForAccess(premiumAccess, history, now)).toEqual(
      history,
    );
    expect(history).toHaveLength(2);
  });

  test("uses nullable limits for unlimited access and never trusts a plan boolean", () => {
    expect(getFeatureLimit(defaultAccessSnapshot, "max_active_programs")).toBe(
      1,
    );
    expect(getFeatureLimit(defaultAccessSnapshot, "max_programs")).toBe(1);
    expect(getFeatureLimit(premiumAccess, "max_active_programs")).toBeNull();
    expect(getFeatureLimit(premiumAccess, "max_programs")).toBeNull();
    expect(canUseFeature(defaultAccessSnapshot, "full_history")).toBe(false);
    expect(canUseFeature(premiumAccess, "full_history")).toBe(true);
    expect(canUseFeature(defaultAccessSnapshot, "exercise_requests")).toBe(
      false,
    );
  });

  test("recognizes only the server-provided admin role", () => {
    expect(isAdmin(defaultAccessSnapshot)).toBe(false);
    expect(isAdmin({ ...defaultAccessSnapshot, role: "admin" })).toBe(true);
  });
});
