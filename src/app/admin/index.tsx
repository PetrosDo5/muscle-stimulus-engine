import { Redirect, router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { OptionChip } from "@/components/option-chip";
import { PremiumBadge } from "@/components/access-gates";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { getMuscleName } from "@/domain/model/names";
import { stimulusModel } from "@/domain/model/registry";
import type { Exercise } from "@/domain/model/types";
import {
  isAdmin,
  type AccessTier,
  type FeatureKey,
} from "@/features/access/access-control";
import {
  assignUserPlan,
  deleteExerciseModelDraft,
  loadAdminAuditLog,
  loadAdminDashboard,
  loadAdminUsers,
  loadExerciseModelDrafts,
  loadPlans,
  saveExerciseModelDraft,
  updatePlanEntitlement,
  updateExerciseAccess,
  type AdminAuditEntry,
  type AdminDashboardStats,
  type AdminUser,
  type ExerciseModelDraft,
  type PlanWithEntitlements,
} from "@/services/supabase/access-admin";
import { useAuth } from "@/services/auth/auth-provider";
import { useAppStore } from "@/state/app-store";

type AdminSection =
  "dashboard" | "users" | "exercises" | "model" | "plans" | "audit";

const sections: { key: AdminSection; label: string }[] = [
  { key: "dashboard", label: "Dashboard" },
  { key: "users", label: "Users" },
  { key: "exercises", label: "Exercises" },
  { key: "model", label: "Model drafts" },
  { key: "plans", label: "Plans" },
  { key: "audit", label: "Audit log" },
];

export default function AdminScreen() {
  const { access } = useAuth();
  const [section, setSection] = useState<AdminSection>("dashboard");
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [plans, setPlans] = useState<PlanWithEntitlements[]>([]);
  const [auditLog, setAuditLog] = useState<AdminAuditEntry[]>([]);
  const [modelDrafts, setModelDrafts] = useState<ExerciseModelDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const refresh = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const [nextStats, nextUsers, nextPlans, nextAuditLog, nextModelDrafts] =
        await Promise.all([
          loadAdminDashboard(),
          loadAdminUsers(),
          loadPlans(),
          loadAdminAuditLog(),
          loadExerciseModelDrafts(),
        ]);
      setStats(nextStats);
      setUsers(nextUsers);
      setPlans(nextPlans);
      setAuditLog(nextAuditLog);
      setModelDrafts(nextModelDrafts);
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load the admin dashboard.",
      );
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin(access)) return;
    let active = true;
    void Promise.all([
      loadAdminDashboard(),
      loadAdminUsers(),
      loadPlans(),
      loadAdminAuditLog(),
      loadExerciseModelDrafts(),
    ])
      .then(
        ([nextStats, nextUsers, nextPlans, nextAuditLog, nextModelDrafts]) => {
          if (!active) return;
          setStats(nextStats);
          setUsers(nextUsers);
          setPlans(nextPlans);
          setAuditLog(nextAuditLog);
          setModelDrafts(nextModelDrafts);
        },
      )
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Could not load the admin dashboard.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [access]);

  if (!isAdmin(access)) return <Redirect href="/(tabs)/settings" />;

  const runMutation = async (
    id: string,
    operation: () => Promise<void>,
    refreshMode: "all" | "dashboard" = "all",
  ) => {
    setBusyId(id);
    setError("");
    try {
      await operation();
      if (refreshMode === "dashboard") {
        void loadAdminDashboard().then(setStats, () => undefined);
      } else {
        await refresh();
      }
      return true;
    } catch (mutationError: unknown) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "The admin change could not be saved.",
      );
      return false;
    } finally {
      setBusyId("");
    }
  };

  return (
    <Screen keyboardShouldPersistTaps="handled" testID="admin-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Exit admin
        </AppText>
      </Pressable>

      <View style={styles.heading}>
        <PremiumBadge label="SECURE ADMIN" />
        <AppText variant="title">Muscle Stimulus control room.</AppText>
        <AppText color={colors.muted}>
          Every mutation below is verified again by the database and written to
          the admin audit log.
        </AppText>
      </View>

      <View style={styles.navigation}>
        {sections.map((item) => (
          <OptionChip
            key={item.key}
            label={item.label}
            onPress={() => setSection(item.key)}
            selected={section === item.key}
          />
        ))}
      </View>

      {error ? (
        <Card style={styles.errorCard}>
          <AppText variant="label" color={colors.red}>
            ADMIN ACTION FAILED
          </AppText>
          <AppText>{error}</AppText>
          <Button
            label="Try again"
            onPress={() => void refresh(true)}
            variant="secondary"
          />
        </Card>
      ) : null}

      {loading ? (
        <Card style={styles.emptyCard}>
          <AppText variant="heading">Loading secure admin data…</AppText>
        </Card>
      ) : section === "dashboard" ? (
        <DashboardSection stats={stats} />
      ) : section === "users" ? (
        <UsersSection
          busyId={busyId}
          onAssign={(userId, planCode) =>
            runMutation(userId, () => assignUserPlan(userId, planCode))
          }
          users={users}
        />
      ) : section === "exercises" ? (
        <ExercisesSection
          busyId={busyId}
          onUpdate={(exerciseId, tier, active) =>
            runMutation(
              exerciseId,
              () =>
                updateExerciseAccess(
                  stimulusModel.model_version,
                  exerciseId,
                  tier,
                  active,
                ),
              "dashboard",
            )
          }
        />
      ) : section === "model" ? (
        <ModelDraftsSection
          busyId={busyId}
          drafts={modelDrafts}
          onDelete={(draftId) =>
            runMutation(draftId, () => deleteExerciseModelDraft(draftId))
          }
          onSave={(input) =>
            runMutation(input.id ?? "new-model-draft", async () => {
              await saveExerciseModelDraft(input);
            })
          }
        />
      ) : section === "plans" ? (
        <PlansSection
          busyId={busyId}
          onUpdate={(planCode, featureKey, enabled, limit) =>
            runMutation(`${planCode}:${featureKey}`, () =>
              updatePlanEntitlement({
                planCode,
                featureKey,
                enabled,
                limit,
              }),
            )
          }
          plans={plans}
        />
      ) : (
        <AuditSection entries={auditLog} />
      )}
    </Screen>
  );
}

function DashboardSection({ stats }: { stats: AdminDashboardStats | null }) {
  if (!stats) {
    return (
      <Card style={styles.emptyCard}>
        <AppText variant="heading">No dashboard data available</AppText>
      </Card>
    );
  }

  const metrics = [
    ["Users", stats.usersTotal],
    ["Free users", stats.freeUsers],
    ["Premium users", stats.premiumUsers],
    ["Exercises", stats.exercisesTotal],
    ["Active exercises", stats.activeExercises],
    ["Free exercises", stats.freeExercises],
    ["Premium exercises", stats.premiumExercises],
  ] as const;

  return (
    <View style={styles.metricGrid}>
      {metrics.map(([label, value]) => (
        <Card key={label} style={styles.metricCard}>
          <AppText variant="display">{value}</AppText>
          <AppText variant="caption">{label.toUpperCase()}</AppText>
        </Card>
      ))}
    </View>
  );
}

function UsersSection({
  users,
  busyId,
  onAssign,
}: {
  users: AdminUser[];
  busyId: string;
  onAssign: (userId: string, planCode: "free" | "premium") => void;
}) {
  if (users.length === 0) {
    return (
      <Card style={styles.emptyCard}>
        <AppText variant="heading">No users found</AppText>
      </Card>
    );
  }
  return (
    <View style={styles.list}>
      {users.map((user) => (
        <Card key={user.id} style={styles.listCard}>
          <View style={styles.rowTop}>
            <View style={styles.rowCopy}>
              <AppText variant="label">@{user.username}</AppText>
              <AppText variant="caption" color={colors.muted}>
                {user.email ?? "No email available"}
              </AppText>
            </View>
            {user.planCode === "premium" ? (
              <PremiumBadge />
            ) : (
              <AppText variant="caption" color={colors.muted}>
                FREE
              </AppText>
            )}
          </View>
          <View style={styles.actions}>
            <Button
              disabled={busyId === user.id || user.planCode === "free"}
              label="Set Free"
              onPress={() => onAssign(user.id, "free")}
              variant="secondary"
              style={styles.actionButton}
            />
            <Button
              disabled={busyId === user.id || user.planCode === "premium"}
              label="Set Premium"
              onPress={() => onAssign(user.id, "premium")}
              style={styles.actionButton}
            />
          </View>
        </Card>
      ))}
    </View>
  );
}

function ExercisesSection({
  busyId,
  onUpdate,
}: {
  busyId: string;
  onUpdate: (
    exerciseId: string,
    tier: AccessTier,
    active: boolean,
  ) => Promise<boolean>;
}) {
  const access = useAppStore((state) => state.access);
  const catalog = useAppStore((state) => state.exerciseAccessCatalog);
  const updateAccessData = useAppStore((state) => state.updateAccessData);
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<"all" | AccessTier>("all");
  const [activity, setActivity] = useState<"all" | "active" | "inactive">(
    "all",
  );
  const freeCoverage = useMemo(() => {
    const freeExercises = stimulusModel.exercises.filter((exercise) => {
      const item = catalog[exercise.exercise_id];
      return item?.isActive && item.accessTier === "free";
    });
    const premiumCount = stimulusModel.exercises.filter((exercise) => {
      const item = catalog[exercise.exercise_id];
      return item?.isActive && item.accessTier === "premium";
    }).length;
    const categories = Object.entries(
      freeExercises.reduce<Record<string, number>>((counts, exercise) => {
        counts[exercise.category] = (counts[exercise.category] ?? 0) + 1;
        return counts;
      }, {}),
    ).sort(([left], [right]) => left.localeCompare(right));
    const uncoveredMuscles = stimulusModel.muscles
      .filter(
        (muscle) =>
          !freeExercises.some(
            (exercise) =>
              (exercise.ect_per_working_set[muscle.muscle_id] ?? 0) > 0,
          ),
      )
      .map((muscle) => getMuscleName(muscle.muscle_id));
    return {
      freeCount: freeExercises.length,
      premiumCount,
      categories,
      uncoveredMuscles,
    };
  }, [catalog]);
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return stimulusModel.exercises
      .filter((exercise) => {
        const item = catalog[exercise.exercise_id];
        if (!item) return false;
        if (tier !== "all" && item.accessTier !== tier) return false;
        if (activity === "active" && !item.isActive) return false;
        if (activity === "inactive" && item.isActive) return false;
        return (
          !normalized ||
          `${exercise.name} ${exercise.category} ${exercise.subcategory}`
            .toLowerCase()
            .includes(normalized)
        );
      })
      .slice(0, 80);
  }, [activity, catalog, query, tier]);

  const update = async (
    exerciseId: string,
    nextTier: AccessTier,
    active: boolean,
  ) => {
    const saved = await onUpdate(exerciseId, nextTier, active);
    if (!saved) return;
    updateAccessData(access, {
      ...catalog,
      [exerciseId]: { accessTier: nextTier, isActive: active },
    });
  };

  return (
    <View style={styles.list}>
      <Card style={styles.coverageCard}>
        <View style={styles.rowTop}>
          <View style={styles.rowCopy}>
            <AppText variant="caption" color={colors.accent}>
              LIVE FREE LIBRARY COVERAGE
            </AppText>
            <AppText variant="title">
              {freeCoverage.freeCount} Free · {freeCoverage.premiumCount}{" "}
              Premium-only
            </AppText>
          </View>
          <PremiumBadge
            label={`${freeCoverage.freeCount + freeCoverage.premiumCount} ACTIVE`}
          />
        </View>
        <View style={styles.coverageCategories}>
          {freeCoverage.categories.map(([categoryName, count]) => (
            <View key={categoryName} style={styles.coveragePill}>
              <AppText variant="caption">
                {categoryName} · {count}
              </AppText>
            </View>
          ))}
        </View>
        <AppText
          variant="caption"
          color={
            freeCoverage.uncoveredMuscles.length === 0
              ? colors.accent
              : colors.amber
          }
        >
          {freeCoverage.uncoveredMuscles.length === 0
            ? `All ${stimulusModel.muscles.length} muscle regions receive ECT from at least one active Free exercise.`
            : `No active Free ECT coverage: ${freeCoverage.uncoveredMuscles.join(", ")}`}
        </AppText>
        <AppText variant="caption" color={colors.muted}>
          Counts update immediately when you change access. Coverage means a
          positive model coefficient; it is not a claim that every region has
          the same exercise variety.
        </AppText>
      </Card>
      <TextInput
        onChangeText={setQuery}
        placeholder="Search exercise"
        placeholderTextColor={colors.muted}
        style={styles.search}
        value={query}
      />
      <View style={styles.filters}>
        {(["all", "free", "premium"] as const).map((value) => (
          <OptionChip
            key={value}
            label={
              value === "all"
                ? "All tiers"
                : value === "free"
                  ? "Free"
                  : "Premium"
            }
            onPress={() => setTier(value)}
            selected={tier === value}
          />
        ))}
        {(["all", "active", "inactive"] as const).map((value) => (
          <OptionChip
            key={value}
            label={value === "all" ? "Any status" : value}
            onPress={() => setActivity(value)}
            selected={activity === value}
          />
        ))}
      </View>
      <AppText variant="caption" color={colors.muted}>
        Showing {results.length} of {stimulusModel.exercises.length}. Exercise
        content and stimulus values remain unchanged.
      </AppText>
      {results.map((exercise) => {
        const item = catalog[exercise.exercise_id];
        if (!item) return null;
        return (
          <Card key={exercise.exercise_id} style={styles.listCard}>
            <View style={styles.rowTop}>
              <View style={styles.rowCopy}>
                <AppText variant="label">{exercise.name}</AppText>
                <AppText variant="caption" color={colors.muted}>
                  {exercise.exercise_id} · {exercise.category} /{" "}
                  {exercise.subcategory}
                </AppText>
              </View>
              {item.accessTier === "premium" ? (
                <PremiumBadge />
              ) : (
                <AppText variant="caption" color={colors.accent}>
                  FREE
                </AppText>
              )}
            </View>
            <View style={styles.actions}>
              <Button
                disabled={busyId === exercise.exercise_id}
                label={
                  item.accessTier === "free" ? "Make Premium" : "Make Free"
                }
                onPress={() =>
                  void update(
                    exercise.exercise_id,
                    item.accessTier === "free" ? "premium" : "free",
                    item.isActive,
                  )
                }
                variant="secondary"
                style={styles.actionButton}
              />
              <Button
                disabled={busyId === exercise.exercise_id}
                label={item.isActive ? "Deactivate" : "Activate"}
                onPress={() =>
                  void update(
                    exercise.exercise_id,
                    item.accessTier,
                    !item.isActive,
                  )
                }
                variant={item.isActive ? "danger" : "primary"}
                style={styles.actionButton}
              />
            </View>
          </Card>
        );
      })}
    </View>
  );
}

type ModelDraftEditor = {
  id: string | null;
  exerciseId: string | null;
  name: string;
  category: string;
  subcategory: string;
  description: string;
  movementPattern: string;
  equipment: string;
  confidence: Exercise["confidence"];
  notes: string;
  coefficients: Record<string, string>;
};

function blankModelDraftEditor(): ModelDraftEditor {
  return {
    id: null,
    exerciseId: null,
    name: "",
    category: "",
    subcategory: "",
    description: "",
    movementPattern: "",
    equipment: "",
    confidence: "Low",
    notes: "",
    coefficients: Object.fromEntries(
      stimulusModel.muscles.map((muscle) => [muscle.muscle_id, ""]),
    ),
  };
}

function exerciseToModelDraftEditor(exercise: Exercise): ModelDraftEditor {
  return {
    id: null,
    exerciseId: exercise.exercise_id,
    name: exercise.name,
    category: exercise.category,
    subcategory: exercise.subcategory,
    description: exercise.description,
    movementPattern: exercise.movement_pattern,
    equipment: exercise.equipment,
    confidence: exercise.confidence,
    notes: exercise.notes,
    coefficients: Object.fromEntries(
      stimulusModel.muscles.map((muscle) => {
        const value = exercise.ect_per_working_set[muscle.muscle_id] ?? 0;
        return [muscle.muscle_id, value > 0 ? String(value) : ""];
      }),
    ),
  };
}

function savedDraftToEditor(draft: ExerciseModelDraft): ModelDraftEditor {
  return {
    id: draft.id,
    exerciseId: draft.exerciseId,
    name: draft.payload.name,
    category: draft.payload.category,
    subcategory: draft.payload.subcategory,
    description: draft.payload.description,
    movementPattern: draft.payload.movement_pattern,
    equipment: draft.payload.equipment,
    confidence: draft.payload.confidence,
    notes: draft.payload.notes,
    coefficients: Object.fromEntries(
      stimulusModel.muscles.map((muscle) => {
        const value = draft.payload.ect_per_working_set[muscle.muscle_id] ?? 0;
        return [muscle.muscle_id, value > 0 ? String(value) : ""];
      }),
    ),
  };
}

function ModelDraftsSection({
  drafts,
  busyId,
  onSave,
  onDelete,
}: {
  drafts: ExerciseModelDraft[];
  busyId: string;
  onSave: (input: {
    id: string | null;
    baseModelVersion: string;
    exerciseId: string | null;
    payload: Omit<Exercise, "exercise_id">;
    status: "draft" | "review_ready";
  }) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<ModelDraftEditor | null>(null);
  const [localError, setLocalError] = useState("");
  const [armedDraftId, setArmedDraftId] = useState("");
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return [];
    return stimulusModel.exercises
      .filter((exercise) =>
        `${exercise.name} ${exercise.exercise_id} ${exercise.category}`
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 12);
  }, [query]);

  function patchEditor(patch: Partial<ModelDraftEditor>) {
    setEditor((current) => (current ? { ...current, ...patch } : current));
  }

  async function save(status: "draft" | "review_ready") {
    if (!editor) return;
    const invalidCoefficient = Object.values(editor.coefficients).some(
      (raw) => {
        if (!raw.trim()) return false;
        const value = Number(raw);
        return !Number.isFinite(value) || value < 0 || value > 1;
      },
    );
    const coefficients = Object.fromEntries(
      Object.entries(editor.coefficients)
        .map(([muscleId, raw]) => [muscleId, Number(raw)] as const)
        .filter(([, value]) => Number.isFinite(value) && value > 0),
    );
    const values = Object.values(coefficients);
    if (
      editor.name.trim().length < 2 ||
      !editor.category.trim() ||
      !editor.subcategory.trim() ||
      editor.description.trim().length < 10 ||
      !editor.movementPattern.trim() ||
      !editor.equipment.trim() ||
      values.length === 0 ||
      invalidCoefficient
    ) {
      setLocalError(
        "Complete every field, write at least 10 description characters, and add at least one ECT coefficient between 0 and 1.",
      );
      return;
    }
    setLocalError("");
    const saved = await onSave({
      id: editor.id,
      baseModelVersion: stimulusModel.model_version,
      exerciseId: editor.exerciseId,
      status,
      payload: {
        name: editor.name.trim(),
        category: editor.category.trim(),
        subcategory: editor.subcategory.trim(),
        description: editor.description.trim(),
        movement_pattern: editor.movementPattern.trim(),
        equipment: editor.equipment.trim(),
        confidence: editor.confidence,
        notes: editor.notes.trim(),
        ect_per_working_set: coefficients,
      },
    });
    if (saved) {
      setEditor(null);
      setQuery("");
    }
  }

  async function removeDraft(id: string) {
    if (armedDraftId !== id) {
      setArmedDraftId(id);
      return;
    }
    if (await onDelete(id)) setArmedDraftId("");
  }

  return (
    <View style={styles.list}>
      <Card style={styles.coverageCard}>
        <AppText variant="caption" color={colors.accent}>
          VERSIONED MODEL WORKFLOW
        </AppText>
        <AppText variant="heading">
          Draft first. Release only after review.
        </AppText>
        <AppText color={colors.muted}>
          These proposals never overwrite live model{" "}
          {stimulusModel.model_version}. They preserve every coefficient and
          source field for a reviewed future model release, keeping old workouts
          reproducible.
        </AppText>
      </Card>

      <Card style={styles.listCard}>
        <View style={styles.rowTop}>
          <View style={styles.rowCopy}>
            <AppText variant="heading">Start a model proposal</AppText>
            <AppText variant="caption" color={colors.muted}>
              Search a live exercise to revise it, or start a brand-new
              exercise.
            </AppText>
          </View>
          <Button
            label="New exercise"
            onPress={() => {
              setEditor(blankModelDraftEditor());
              setArmedDraftId("");
            }}
            variant="secondary"
          />
        </View>
        <TextInput
          onChangeText={setQuery}
          placeholder="Search live exercise by name or ID"
          placeholderTextColor={colors.muted}
          style={styles.search}
          value={query}
        />
        {results.map((exercise) => (
          <Pressable
            key={exercise.exercise_id}
            onPress={() => {
              setEditor(exerciseToModelDraftEditor(exercise));
              setLocalError("");
              setArmedDraftId("");
            }}
            style={styles.modelSearchResult}
          >
            <View style={styles.rowCopy}>
              <AppText variant="label">{exercise.name}</AppText>
              <AppText variant="caption" color={colors.muted}>
                {exercise.exercise_id} · {exercise.category} /{" "}
                {exercise.subcategory}
              </AppText>
            </View>
            <AppText variant="label" color={colors.accent}>
              Draft change →
            </AppText>
          </Pressable>
        ))}
      </Card>

      {editor ? (
        <Card style={styles.modelEditor}>
          <View style={styles.rowTop}>
            <View style={styles.rowCopy}>
              <AppText variant="heading">
                {editor.id
                  ? "Edit saved draft"
                  : editor.exerciseId
                    ? `Proposed change · ${editor.exerciseId}`
                    : "Proposed new exercise"}
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                Base model {stimulusModel.model_version}
              </AppText>
            </View>
            <Button
              label="Close"
              onPress={() => setEditor(null)}
              variant="ghost"
            />
          </View>

          <ModelTextField
            label="NAME"
            onChange={(name) => patchEditor({ name })}
            value={editor.name}
          />
          <View style={styles.twoColumns}>
            <ModelTextField
              label="CATEGORY"
              onChange={(category) => patchEditor({ category })}
              value={editor.category}
            />
            <ModelTextField
              label="SUBCATEGORY"
              onChange={(subcategory) => patchEditor({ subcategory })}
              value={editor.subcategory}
            />
          </View>
          <ModelTextField
            label="DESCRIPTION"
            multiline
            onChange={(description) => patchEditor({ description })}
            value={editor.description}
          />
          <View style={styles.twoColumns}>
            <ModelTextField
              label="MOVEMENT PATTERN"
              onChange={(movementPattern) => patchEditor({ movementPattern })}
              value={editor.movementPattern}
            />
            <ModelTextField
              label="EQUIPMENT"
              onChange={(equipment) => patchEditor({ equipment })}
              value={editor.equipment}
            />
          </View>
          <View style={styles.fieldGroup}>
            <AppText variant="caption">CONFIDENCE</AppText>
            <View style={styles.filters}>
              {(["Moderate", "Low-Moderate", "Low"] as const).map((value) => (
                <OptionChip
                  key={value}
                  label={value}
                  onPress={() => patchEditor({ confidence: value })}
                  selected={editor.confidence === value}
                />
              ))}
            </View>
          </View>
          <ModelTextField
            label="MODEL NOTES / EVIDENCE"
            multiline
            onChange={(notes) => patchEditor({ notes })}
            value={editor.notes}
          />

          <View style={styles.coefficientHeading}>
            <View style={styles.rowCopy}>
              <AppText variant="heading">ECT per working set</AppText>
              <AppText variant="caption" color={colors.muted}>
                Blank means zero. Every value must remain between 0 and 1.
              </AppText>
            </View>
          </View>
          <View style={styles.coefficientGrid}>
            {stimulusModel.muscles.map((muscle) => (
              <View key={muscle.muscle_id} style={styles.coefficientRow}>
                <View style={styles.rowCopy}>
                  <AppText variant="label">
                    {getMuscleName(muscle.muscle_id)}
                  </AppText>
                  <AppText variant="caption" color={colors.muted}>
                    {muscle.muscle_id}
                  </AppText>
                </View>
                <TextInput
                  inputMode="decimal"
                  maxLength={5}
                  onChangeText={(raw) => {
                    const value = raw.replace(",", ".").replace(/[^0-9.]/g, "");
                    patchEditor({
                      coefficients: {
                        ...editor.coefficients,
                        [muscle.muscle_id]: value,
                      },
                    });
                  }}
                  placeholder="0"
                  placeholderTextColor={colors.muted}
                  style={styles.coefficientInput}
                  value={editor.coefficients[muscle.muscle_id] ?? ""}
                />
              </View>
            ))}
          </View>

          {localError ? (
            <AppText variant="caption" color={colors.red}>
              {localError}
            </AppText>
          ) : null}
          <View style={styles.actions}>
            <Button
              disabled={busyId === (editor.id ?? "new-model-draft")}
              label="Save draft"
              onPress={() => void save("draft")}
              variant="secondary"
              style={styles.actionButton}
            />
            <Button
              disabled={busyId === (editor.id ?? "new-model-draft")}
              label="Mark ready for review"
              onPress={() => void save("review_ready")}
              style={styles.actionButton}
            />
          </View>
        </Card>
      ) : null}

      <AppText variant="heading">Saved model proposals</AppText>
      {drafts.length === 0 ? (
        <Card style={styles.emptyCard}>
          <AppText>No model drafts yet.</AppText>
        </Card>
      ) : (
        drafts.map((draft) => (
          <Card key={draft.id} style={styles.listCard}>
            <View style={styles.rowTop}>
              <View style={styles.rowCopy}>
                <AppText variant="heading">{draft.payload.name}</AppText>
                <AppText variant="caption" color={colors.muted}>
                  {draft.exerciseId ?? "NEW EXERCISE"} · base{" "}
                  {draft.baseModelVersion}
                </AppText>
              </View>
              <PremiumBadge
                label={
                  draft.status === "review_ready" ? "REVIEW READY" : "DRAFT"
                }
              />
            </View>
            <AppText color={colors.muted} numberOfLines={3}>
              {draft.payload.description}
            </AppText>
            <AppText variant="caption" color={colors.muted}>
              Updated {new Date(draft.updatedAt).toLocaleString()}
            </AppText>
            <View style={styles.actions}>
              <Button
                disabled={busyId === draft.id}
                label="Edit"
                onPress={() => {
                  setEditor(savedDraftToEditor(draft));
                  setArmedDraftId("");
                }}
                variant="secondary"
                style={styles.actionButton}
              />
              <Button
                disabled={busyId === draft.id}
                label={
                  armedDraftId === draft.id ? "Confirm delete" : "Delete draft"
                }
                onPress={() => void removeDraft(draft.id)}
                variant="danger"
                style={styles.actionButton}
              />
              {armedDraftId === draft.id ? (
                <Button
                  label="Cancel"
                  onPress={() => setArmedDraftId("")}
                  variant="ghost"
                  style={styles.actionButton}
                />
              ) : null}
            </View>
          </Card>
        ))
      )}
    </View>
  );
}

function ModelTextField({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <View style={styles.fieldGroup}>
      <AppText variant="caption">{label}</AppText>
      <TextInput
        maxLength={multiline ? 4000 : 160}
        multiline={multiline}
        onChangeText={onChange}
        placeholderTextColor={colors.muted}
        style={[styles.search, multiline ? styles.modelMultiline : null]}
        value={value}
      />
    </View>
  );
}

function PlansSection({
  plans,
  busyId,
  onUpdate,
}: {
  plans: PlanWithEntitlements[];
  busyId: string;
  onUpdate: (
    planCode: "free" | "premium",
    featureKey: FeatureKey,
    enabled: boolean,
    limit: number | null,
  ) => void;
}) {
  const [limits, setLimits] = useState<Record<string, string>>({});
  if (plans.length === 0) {
    return (
      <Card style={styles.emptyCard}>
        <AppText variant="heading">No plans configured</AppText>
      </Card>
    );
  }
  return (
    <View style={styles.list}>
      {plans.map((plan) => (
        <Card key={plan.id} style={styles.planCard}>
          <View style={styles.rowTop}>
            <View style={styles.rowCopy}>
              <AppText variant="title">{plan.name}</AppText>
              <AppText color={colors.muted}>{plan.description}</AppText>
            </View>
            {plan.code === "premium" ? <PremiumBadge /> : null}
          </View>
          <View style={styles.entitlements}>
            {Object.entries(plan.entitlements).map(([key, entitlement]) => {
              if (!entitlement) return null;
              const unsupported =
                key === "exercise_requests" || key === "ai_recommendations";
              const availability = entitlement?.metadata.availability;
              const status = entitlement?.enabled
                ? entitlement.limit === null
                  ? "LIVE · UNLIMITED"
                  : `LIVE · LIMIT ${entitlement.limit}`
                : availability === "roadmap"
                  ? "ROADMAP · OFF"
                  : "OFF";
              const recordKey = `${plan.code}:${key}`;
              const limitText =
                limits[recordKey] ??
                (entitlement.limit === null ? "" : String(entitlement.limit));
              const parsedLimit =
                limitText.trim() === "" ? null : Number(limitText);
              const validLimit =
                parsedLimit === null ||
                (Number.isInteger(parsedLimit) && parsedLimit >= 0);
              return (
                <View key={key} style={styles.entitlementEditor}>
                  <View style={styles.entitlementRow}>
                    <View style={styles.rowCopy}>
                      <AppText variant="label">
                        {key.replaceAll("_", " ")}
                      </AppText>
                      <AppText
                        variant="caption"
                        color={
                          entitlement.enabled
                            ? colors.accent
                            : availability === "roadmap"
                              ? colors.amber
                              : colors.muted
                        }
                      >
                        {status}
                      </AppText>
                    </View>
                    <Button
                      disabled={
                        busyId === recordKey || !validLimit || unsupported
                      }
                      label={
                        unsupported
                          ? "Locked off"
                          : entitlement.enabled
                            ? "Disable"
                            : "Enable"
                      }
                      onPress={() =>
                        onUpdate(
                          plan.code,
                          key as FeatureKey,
                          !entitlement.enabled,
                          parsedLimit,
                        )
                      }
                      variant={entitlement.enabled ? "danger" : "secondary"}
                    />
                  </View>
                  <View style={styles.limitRow}>
                    <AppText variant="caption" color={colors.muted}>
                      LIMIT (BLANK = UNLIMITED)
                    </AppText>
                    <TextInput
                      inputMode="numeric"
                      onChangeText={(value) =>
                        setLimits((current) => ({
                          ...current,
                          [recordKey]: value.replace(/[^0-9]/g, ""),
                        }))
                      }
                      placeholder="Unlimited"
                      placeholderTextColor={colors.muted}
                      style={styles.limitInput}
                      value={limitText}
                    />
                    <Button
                      disabled={
                        busyId === recordKey ||
                        !validLimit ||
                        unsupported ||
                        parsedLimit === entitlement.limit
                      }
                      label="Save limit"
                      onPress={() =>
                        onUpdate(
                          plan.code,
                          key as FeatureKey,
                          entitlement.enabled,
                          parsedLimit,
                        )
                      }
                      variant="secondary"
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </Card>
      ))}
    </View>
  );
}

function AuditSection({ entries }: { entries: AdminAuditEntry[] }) {
  if (entries.length === 0) {
    return (
      <Card style={styles.emptyCard}>
        <AppText variant="heading">No admin changes recorded</AppText>
      </Card>
    );
  }

  return (
    <View style={styles.list}>
      <Card style={styles.coverageCard}>
        <AppText variant="caption" color={colors.accent}>
          IMMUTABLE ADMIN HISTORY
        </AppText>
        <AppText color={colors.muted}>
          The latest {entries.length} privileged changes are shown below. Users
          cannot read or alter this log.
        </AppText>
      </Card>
      {entries.map((entry) => (
        <Card key={entry.id} style={styles.listCard}>
          <View style={styles.rowTop}>
            <View style={styles.rowCopy}>
              <AppText variant="label">
                {entry.action.replaceAll("_", " ")}
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                {entry.entityType} · {entry.entityId}
              </AppText>
            </View>
            <AppText variant="caption" color={colors.accent}>
              @{entry.adminUsername}
            </AppText>
          </View>
          <AppText variant="caption" color={colors.muted}>
            {new Date(entry.createdAt).toLocaleString()}
          </AppText>
          <View style={styles.auditData}>
            <AppText variant="caption" color={colors.muted} numberOfLines={4}>
              BEFORE ·{" "}
              {entry.beforeData ? JSON.stringify(entry.beforeData) : "none"}
            </AppText>
            <AppText variant="caption" color={colors.muted} numberOfLines={4}>
              AFTER ·{" "}
              {entry.afterData ? JSON.stringify(entry.afterData) : "none"}
            </AppText>
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8, marginTop: 28, marginBottom: 20 },
  navigation: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 16,
  },
  metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metricCard: { flexGrow: 1, flexBasis: 150, gap: 4 },
  list: { gap: 10 },
  listCard: { gap: 12 },
  emptyCard: { gap: 7 },
  errorCard: {
    gap: 10,
    marginBottom: 14,
    backgroundColor: "#35191A",
    borderColor: "#663031",
  },
  rowTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  rowCopy: { flex: 1, gap: 3 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionButton: { flex: 1, minWidth: 120 },
  search: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.ink,
  },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  planCard: { gap: 16 },
  entitlements: { gap: 8 },
  entitlementRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  entitlementEditor: {
    gap: 9,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  limitRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  limitInput: {
    minWidth: 105,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.ink,
  },
  auditData: {
    gap: 6,
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  modelSearchResult: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modelEditor: { gap: 14, backgroundColor: "#10291C", borderColor: "#245338" },
  fieldGroup: { flex: 1, minWidth: 180, gap: 6 },
  twoColumns: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  modelMultiline: { minHeight: 92, textAlignVertical: "top" },
  coefficientHeading: { marginTop: 6 },
  coefficientGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  coefficientRow: {
    flexGrow: 1,
    flexBasis: 235,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  coefficientInput: {
    width: 72,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    paddingHorizontal: 10,
    textAlign: "center",
  },
  coverageCard: {
    gap: 12,
    marginBottom: 4,
    backgroundColor: "#10291C",
    borderColor: "#245338",
  },
  coverageCategories: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  coveragePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.surfaceRaised,
  },
});
