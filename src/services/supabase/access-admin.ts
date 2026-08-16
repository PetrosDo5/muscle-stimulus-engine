import type {
  AccessTier,
  Entitlement,
  FeatureKey,
  PlanCode,
} from "@/features/access/access-control";
import { supabase } from "./client";
import type { Exercise } from "@/domain/model/types";

export type AdminDashboardStats = {
  usersTotal: number;
  freeUsers: number;
  premiumUsers: number;
  exercisesTotal: number;
  activeExercises: number;
  freeExercises: number;
  premiumExercises: number;
};

export type AdminUser = {
  id: string;
  username: string;
  displayName: string | null;
  email: string | null;
  planCode: PlanCode;
  createdAt: string;
};

export type PlanWithEntitlements = {
  id: string;
  code: PlanCode;
  name: string;
  description: string;
  entitlements: Partial<Record<FeatureKey, Entitlement>>;
};

export type AdminAuditEntry = {
  id: number;
  adminUserId: string;
  adminUsername: string;
  action: string;
  entityType: string;
  entityId: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: string;
};

export type ExerciseModelDraftStatus =
  "draft" | "review_ready" | "approved" | "rejected";

export type ExerciseModelDraft = {
  id: string;
  baseModelVersion: string;
  exerciseId: string | null;
  payload: Omit<Exercise, "exercise_id">;
  status: ExerciseModelDraftStatus;
  reviewNotes: string;
  createdAt: string;
  updatedAt: string;
};

function getClient() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function loadAdminDashboard(): Promise<AdminDashboardStats> {
  const { data, error } = await getClient().rpc("admin_dashboard");
  throwIfError(error);
  return data as AdminDashboardStats;
}

export async function loadAdminUsers(): Promise<AdminUser[]> {
  const { data, error } = await getClient().rpc("admin_list_users");
  throwIfError(error);
  return (data ?? []) as AdminUser[];
}

export async function assignUserPlan(
  userId: string,
  planCode: PlanCode,
): Promise<void> {
  const { error } = await getClient().rpc("admin_assign_user_plan", {
    target_user_id: userId,
    requested_plan_code: planCode,
    requested_expires_at: null,
  });
  throwIfError(error);
}

export async function updateExerciseAccess(
  modelVersion: string,
  exerciseId: string,
  accessTier: AccessTier,
  isActive: boolean,
): Promise<void> {
  const { error } = await getClient().rpc("admin_update_exercise_access", {
    requested_model_version: modelVersion,
    requested_exercise_id: exerciseId,
    requested_access_tier: accessTier,
    requested_is_active: isActive,
  });
  throwIfError(error);
}

export async function loadPlans(): Promise<PlanWithEntitlements[]> {
  const { data, error } = await getClient()
    .from("plans")
    .select(
      "id,code,name,description,plan_entitlements(feature_key,is_enabled,limit_value,metadata)",
    )
    .eq("is_active", true)
    .order("code");
  throwIfError(error);

  return (data ?? []).map((plan) => ({
    id: String(plan.id),
    code: plan.code === "premium" ? "premium" : "free",
    name: String(plan.name),
    description: String(plan.description ?? ""),
    entitlements: Object.fromEntries(
      (plan.plan_entitlements ?? []).map((entitlement) => [
        entitlement.feature_key,
        {
          enabled: entitlement.is_enabled === true,
          limit:
            entitlement.limit_value === null
              ? null
              : Number(entitlement.limit_value),
          metadata:
            entitlement.metadata && typeof entitlement.metadata === "object"
              ? entitlement.metadata
              : {},
        },
      ]),
    ),
  }));
}

export async function updatePlanEntitlement(input: {
  planCode: PlanCode;
  featureKey: FeatureKey;
  enabled: boolean;
  limit: number | null;
}): Promise<void> {
  const { error } = await getClient().rpc("admin_update_plan_entitlement", {
    requested_plan_code: input.planCode,
    requested_feature_key: input.featureKey,
    requested_is_enabled: input.enabled,
    requested_limit_value: input.limit,
  });
  throwIfError(error);
}

export async function loadAdminAuditLog(
  limit = 100,
): Promise<AdminAuditEntry[]> {
  const { data, error } = await getClient().rpc("admin_list_audit_log", {
    requested_limit: limit,
  });
  throwIfError(error);
  return (data ?? []).map((entry: Record<string, unknown>) => ({
    id: Number(entry.id),
    adminUserId: String(entry.admin_user_id),
    adminUsername: String(entry.admin_username),
    action: String(entry.action),
    entityType: String(entry.entity_type),
    entityId: String(entry.entity_id),
    beforeData:
      entry.before_data && typeof entry.before_data === "object"
        ? (entry.before_data as Record<string, unknown>)
        : null,
    afterData:
      entry.after_data && typeof entry.after_data === "object"
        ? (entry.after_data as Record<string, unknown>)
        : null,
    createdAt: String(entry.created_at),
  }));
}

export async function loadExerciseModelDrafts(): Promise<ExerciseModelDraft[]> {
  const { data, error } = await getClient().rpc(
    "admin_list_exercise_model_drafts",
  );
  throwIfError(error);
  return (data ?? []).map((draft: Record<string, unknown>) => ({
    id: String(draft.id),
    baseModelVersion: String(draft.base_model_version),
    exerciseId: draft.exercise_id ? String(draft.exercise_id) : null,
    payload: draft.payload as Omit<Exercise, "exercise_id">,
    status: draft.status as ExerciseModelDraftStatus,
    reviewNotes: String(draft.review_notes ?? ""),
    createdAt: String(draft.created_at),
    updatedAt: String(draft.updated_at),
  }));
}

export async function saveExerciseModelDraft(input: {
  id: string | null;
  baseModelVersion: string;
  exerciseId: string | null;
  payload: Omit<Exercise, "exercise_id">;
  status: "draft" | "review_ready";
}): Promise<string> {
  const { data, error } = await getClient().rpc(
    "admin_save_exercise_model_draft",
    {
      requested_draft_id: input.id,
      requested_base_model_version: input.baseModelVersion,
      requested_exercise_id: input.exerciseId,
      requested_payload: input.payload,
      requested_status: input.status,
    },
  );
  throwIfError(error);
  if (typeof data !== "string") throw new Error("Model draft was not saved.");
  return data;
}

export async function deleteExerciseModelDraft(id: string): Promise<void> {
  const { error } = await getClient().rpc("admin_delete_exercise_model_draft", {
    requested_draft_id: id,
  });
  throwIfError(error);
}
