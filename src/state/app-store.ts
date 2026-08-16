import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { stimulusModel } from "@/domain/model/registry";
import type {
  LoggedSet,
  TrainingDays,
  WorkoutSession,
} from "@/domain/model/types";
import {
  canUseExercise,
  createUnavailableExerciseAccessCatalog,
  defaultAccessSnapshot,
  isDateVisibleForAccess,
  type AccessSnapshot,
  type ExerciseAccessCatalog,
} from "@/features/access/access-control";
import { createId } from "@/lib/id";
import { isSupabaseConfigured } from "@/services/supabase/client";
import {
  deleteWorkoutFromCloud,
  syncFavoriteExercise,
  syncUserProfile,
  syncWorkout,
  type CloudUserData,
} from "@/services/supabase/user-data";

export type Goal = "build-muscle" | "balanced" | "weak-points";
export type Experience = "beginner" | "intermediate" | "advanced";
export type Units = "kg" | "lb";
export type AppTheme = "system" | "dark" | "light";
export type CloudStatus = "idle" | "syncing" | "synced" | "error";
export type WorkoutEditorTarget = "current" | "editing";

export type PlannedWorkoutExerciseInput = {
  exerciseId: string;
  prescribedSets: number;
  notes?: string;
};

export type UserProfile = {
  onboardingComplete: boolean;
  goal: Goal;
  experience: Experience;
  trainingDays: TrainingDays;
  units: Units;
  theme: AppTheme;
  language: "en" | "el";
  timeZone: string;
};

type OnboardingInput = Pick<
  UserProfile,
  "goal" | "experience" | "trainingDays"
>;

type AppState = {
  ownerId: string | null;
  profile: UserProfile;
  access: AccessSnapshot;
  exerciseAccessCatalog: ExerciseAccessCatalog;
  currentWorkout: WorkoutSession;
  currentWorkoutDateCustomized: boolean;
  editingWorkout: WorkoutSession | null;
  history: WorkoutSession[];
  favoriteExerciseIds: string[];
  cloudStatus: CloudStatus;
  cloudError: string | null;
  prepareForUser: (userId: string) => void;
  hydrateUserData: (userId: string, data: CloudUserData) => void;
  clearUserData: () => void;
  completeOnboarding: (input: OnboardingInput) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateAccessData: (
    access: AccessSnapshot,
    exerciseAccessCatalog: ExerciseAccessCatalog,
  ) => void;
  prepareCurrentWorkoutDate: () => void;
  setWorkoutStartedAt: (
    startedAt: string,
    target?: WorkoutEditorTarget,
  ) => void;
  addExercise: (exerciseId: string, target?: WorkoutEditorTarget) => void;
  startWorkoutFromPlan: (
    exercises: PlannedWorkoutExerciseInput[],
    options?: { replace?: boolean; startedAt?: string },
  ) => boolean;
  removeExercise: (
    loggedExerciseId: string,
    target?: WorkoutEditorTarget,
  ) => void;
  addSet: (
    loggedExerciseId: string,
    warmup?: boolean,
    target?: WorkoutEditorTarget,
  ) => void;
  updateSet: (
    loggedExerciseId: string,
    setId: string,
    patch: Partial<Omit<LoggedSet, "id">>,
    target?: WorkoutEditorTarget,
  ) => void;
  removeSet: (
    loggedExerciseId: string,
    setId: string,
    target?: WorkoutEditorTarget,
  ) => void;
  updateExerciseNotes: (
    loggedExerciseId: string,
    notes: string,
    target?: WorkoutEditorTarget,
  ) => void;
  startEditingWorkout: (workoutId: string) => boolean;
  cancelEditingWorkout: () => void;
  saveEditingWorkout: () => WorkoutSession | null;
  deleteWorkout: (workoutId: string) => boolean;
  finishWorkout: () => WorkoutSession | null;
  discardWorkout: () => void;
  toggleFavorite: (exerciseId: string) => void;
};

function createSet(isWarmup = false): LoggedSet {
  return {
    id: createId("set"),
    reps: isWarmup ? 8 : 10,
    weightKg: null,
    isWarmup,
    completed: true,
  };
}

function createWorkout(): WorkoutSession {
  return {
    id: createId("workout"),
    startedAt: new Date().toISOString(),
    completedAt: null,
    modelVersion: stimulusModel.model_version,
    exercises: [],
  };
}

function cloneWorkout(workout: WorkoutSession): WorkoutSession {
  return {
    ...workout,
    exercises: workout.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => ({ ...set })),
    })),
  };
}

function sortWorkoutHistory(history: WorkoutSession[]): WorkoutSession[] {
  return [...history].sort((left, right) =>
    right.startedAt.localeCompare(left.startedAt),
  );
}

function updateTargetWorkout(
  state: Pick<AppState, "currentWorkout" | "editingWorkout">,
  target: WorkoutEditorTarget,
  update: (workout: WorkoutSession) => WorkoutSession,
): Partial<AppState> {
  if (target === "editing") {
    return state.editingWorkout
      ? { editingWorkout: update(state.editingWorkout) }
      : {};
  }
  return { currentWorkout: update(state.currentWorkout) };
}

const defaultProfile: UserProfile = {
  onboardingComplete: false,
  goal: "build-muscle",
  experience: "beginner",
  trainingDays: 3,
  units: "kg",
  theme: "dark",
  language: "en",
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
};

const defaultExerciseAccessCatalog = createUnavailableExerciseAccessCatalog(
  stimulusModel.exercises.map((exercise) => exercise.exercise_id),
);

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => {
      let syncQueue = Promise.resolve();
      let pendingSyncs = 0;

      function runCloudSync(operation: () => Promise<void>): void {
        if (!isSupabaseConfigured || !get().ownerId) return;

        pendingSyncs += 1;
        set({ cloudStatus: "syncing", cloudError: null });
        const queuedOperation = syncQueue
          .catch(() => undefined)
          .then(operation);
        syncQueue = queuedOperation;

        void queuedOperation
          .then(() => {
            pendingSyncs -= 1;
            if (pendingSyncs === 0) {
              set({ cloudStatus: "synced", cloudError: null });
            }
          })
          .catch((error: unknown) => {
            pendingSyncs -= 1;
            set({
              cloudStatus: "error",
              cloudError:
                error instanceof Error ? error.message : "Cloud sync failed.",
            });
          });
      }

      return {
        ownerId: null,
        profile: defaultProfile,
        access: defaultAccessSnapshot,
        exerciseAccessCatalog: defaultExerciseAccessCatalog,
        currentWorkout: createWorkout(),
        currentWorkoutDateCustomized: false,
        editingWorkout: null,
        history: [],
        favoriteExerciseIds: [],
        cloudStatus: "idle",
        cloudError: null,
        prepareForUser: (userId) => {
          if (get().ownerId === userId) return;
          set({
            ownerId: userId,
            profile: { ...defaultProfile },
            access: defaultAccessSnapshot,
            exerciseAccessCatalog: defaultExerciseAccessCatalog,
            currentWorkout: createWorkout(),
            currentWorkoutDateCustomized: false,
            editingWorkout: null,
            history: [],
            favoriteExerciseIds: [],
            cloudStatus: "syncing",
            cloudError: null,
          });
        },
        hydrateUserData: (userId, data) => {
          if (get().ownerId !== userId) return;
          set({
            profile: data.profile,
            access: data.access,
            exerciseAccessCatalog: data.exerciseAccessCatalog,
            editingWorkout: null,
            history: sortWorkoutHistory(data.history),
            favoriteExerciseIds: data.favoriteExerciseIds,
            cloudStatus: "synced",
            cloudError: null,
          });
        },
        clearUserData: () =>
          set({
            ownerId: null,
            profile: { ...defaultProfile },
            access: defaultAccessSnapshot,
            exerciseAccessCatalog: defaultExerciseAccessCatalog,
            currentWorkout: createWorkout(),
            currentWorkoutDateCustomized: false,
            editingWorkout: null,
            history: [],
            favoriteExerciseIds: [],
            cloudStatus: "idle",
            cloudError: null,
          }),
        completeOnboarding: (input) =>
          set((state) => {
            const profile = {
              ...state.profile,
              ...input,
              onboardingComplete: true,
            };
            runCloudSync(() => syncUserProfile(profile));
            return { profile };
          }),
        updateProfile: (patch) =>
          set((state) => {
            const profile = { ...state.profile, ...patch };
            runCloudSync(() => syncUserProfile(profile));
            return { profile };
          }),
        updateAccessData: (access, exerciseAccessCatalog) =>
          set({ access, exerciseAccessCatalog }),
        prepareCurrentWorkoutDate: () =>
          set((state) => {
            if (
              state.currentWorkout.exercises.length > 0 ||
              state.currentWorkoutDateCustomized
            ) {
              return {};
            }
            return {
              currentWorkout: {
                ...state.currentWorkout,
                startedAt: new Date().toISOString(),
              },
            };
          }),
        setWorkoutStartedAt: (startedAt, target = "current") => {
          if (Number.isNaN(new Date(startedAt).getTime())) return;
          if (!isDateVisibleForAccess(get().access, new Date(startedAt)))
            return;
          set((state) => ({
            ...updateTargetWorkout(state, target, (workout) => ({
              ...workout,
              startedAt,
            })),
            ...(target === "current"
              ? { currentWorkoutDateCustomized: true }
              : {}),
          }));
        },
        addExercise: (exerciseId, target = "current") =>
          set((state) => {
            const dateMustBeConfirmed =
              target === "current" &&
              state.currentWorkout.exercises.length === 0 &&
              !state.currentWorkoutDateCustomized;
            if (dateMustBeConfirmed) return {};
            if (
              !canUseExercise(
                state.access,
                state.exerciseAccessCatalog,
                exerciseId,
              )
            ) {
              return {};
            }
            return updateTargetWorkout(state, target, (workout) => ({
              ...workout,
              exercises: [
                ...workout.exercises,
                {
                  id: createId("exercise"),
                  exerciseId,
                  notes: "",
                  sets: [createSet(), createSet(), createSet()],
                },
              ],
            }));
          }),
        startWorkoutFromPlan: (exercises, options) => {
          const state = get();
          const requestedStart = options?.startedAt
            ? new Date(options.startedAt)
            : null;
          if (
            exercises.length === 0 ||
            (requestedStart
              ? Number.isNaN(requestedStart.getTime()) ||
                !isDateVisibleForAccess(state.access, requestedStart)
              : !state.currentWorkoutDateCustomized)
          ) {
            return false;
          }
          if (
            state.currentWorkout.exercises.length > 0 &&
            options?.replace !== true
          ) {
            return false;
          }

          const seenExerciseIds = new Set<string>();
          for (const exercise of exercises) {
            if (
              seenExerciseIds.has(exercise.exerciseId) ||
              !Number.isInteger(exercise.prescribedSets) ||
              exercise.prescribedSets < 1 ||
              exercise.prescribedSets > 30 ||
              !canUseExercise(
                state.access,
                state.exerciseAccessCatalog,
                exercise.exerciseId,
              )
            ) {
              return false;
            }
            seenExerciseIds.add(exercise.exerciseId);
          }

          set({
            currentWorkout: {
              ...state.currentWorkout,
              startedAt: requestedStart
                ? requestedStart.toISOString()
                : state.currentWorkout.startedAt,
              exercises: exercises.map((exercise) => ({
                id: createId("exercise"),
                exerciseId: exercise.exerciseId,
                notes: (exercise.notes ?? "").slice(0, 2000),
                sets: Array.from({ length: exercise.prescribedSets }, () =>
                  createSet(),
                ),
              })),
            },
            currentWorkoutDateCustomized: true,
          });
          return true;
        },
        removeExercise: (loggedExerciseId, target = "current") =>
          set((state) =>
            updateTargetWorkout(state, target, (workout) => ({
              ...workout,
              exercises: workout.exercises.filter(
                (exercise) => exercise.id !== loggedExerciseId,
              ),
            })),
          ),
        addSet: (loggedExerciseId, warmup = false, target = "current") =>
          set((state) =>
            updateTargetWorkout(state, target, (workout) => ({
              ...workout,
              exercises: workout.exercises.map((exercise) =>
                exercise.id === loggedExerciseId
                  ? { ...exercise, sets: [...exercise.sets, createSet(warmup)] }
                  : exercise,
              ),
            })),
          ),
        updateSet: (loggedExerciseId, setId, patch, target = "current") =>
          set((state) =>
            updateTargetWorkout(state, target, (workout) => ({
              ...workout,
              exercises: workout.exercises.map((exercise) =>
                exercise.id === loggedExerciseId
                  ? {
                      ...exercise,
                      sets: exercise.sets.map((loggedSet) =>
                        loggedSet.id === setId
                          ? { ...loggedSet, ...patch }
                          : loggedSet,
                      ),
                    }
                  : exercise,
              ),
            })),
          ),
        removeSet: (loggedExerciseId, setId, target = "current") =>
          set((state) =>
            updateTargetWorkout(state, target, (workout) => ({
              ...workout,
              exercises: workout.exercises.map((exercise) =>
                exercise.id === loggedExerciseId
                  ? {
                      ...exercise,
                      sets: exercise.sets.filter(
                        (loggedSet) => loggedSet.id !== setId,
                      ),
                    }
                  : exercise,
              ),
            })),
          ),
        updateExerciseNotes: (loggedExerciseId, notes, target = "current") =>
          set((state) =>
            updateTargetWorkout(state, target, (workout) => ({
              ...workout,
              exercises: workout.exercises.map((exercise) =>
                exercise.id === loggedExerciseId
                  ? { ...exercise, notes }
                  : exercise,
              ),
            })),
          ),
        startEditingWorkout: (workoutId) => {
          const workout = get().history.find((item) => item.id === workoutId);
          if (!workout) return false;
          set({ editingWorkout: cloneWorkout(workout) });
          return true;
        },
        cancelEditingWorkout: () => set({ editingWorkout: null }),
        saveEditingWorkout: () => {
          const workout = get().editingWorkout;
          if (!workout || workout.exercises.length === 0) return null;
          const saved = cloneWorkout(workout);
          set((state) => ({
            history: sortWorkoutHistory(
              state.history.map((item) =>
                item.id === saved.id ? saved : item,
              ),
            ),
            editingWorkout: null,
          }));
          runCloudSync(() => syncWorkout(saved));
          return saved;
        },
        deleteWorkout: (workoutId) => {
          if (!get().history.some((workout) => workout.id === workoutId)) {
            return false;
          }
          set((state) => ({
            history: state.history.filter(
              (workout) => workout.id !== workoutId,
            ),
            editingWorkout:
              state.editingWorkout?.id === workoutId
                ? null
                : state.editingWorkout,
          }));
          runCloudSync(() => deleteWorkoutFromCloud(workoutId));
          return true;
        },
        finishWorkout: () => {
          const workout = get().currentWorkout;
          if (
            workout.exercises.length === 0 ||
            !isDateVisibleForAccess(get().access, new Date(workout.startedAt))
          ) {
            return null;
          }
          const finished = {
            ...workout,
            completedAt: new Date().toISOString(),
          };
          set((state) => ({
            history: sortWorkoutHistory([finished, ...state.history]),
            currentWorkout: createWorkout(),
            currentWorkoutDateCustomized: false,
          }));
          runCloudSync(() => syncWorkout(finished));
          return finished;
        },
        discardWorkout: () =>
          set({
            currentWorkout: createWorkout(),
            currentWorkoutDateCustomized: false,
          }),
        toggleFavorite: (exerciseId) =>
          set((state) => {
            const favorite = !state.favoriteExerciseIds.includes(exerciseId);
            runCloudSync(() => syncFavoriteExercise(exerciseId, favorite));
            return {
              favoriteExerciseIds: favorite
                ? [...state.favoriteExerciseIds, exerciseId]
                : state.favoriteExerciseIds.filter((id) => id !== exerciseId),
            };
          }),
      };
    },
    {
      name: "muscle-stimulus-engine-v1",
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (state) => ({
        ownerId: state.ownerId,
        profile: state.profile,
        currentWorkout: state.currentWorkout,
        currentWorkoutDateCustomized: state.currentWorkoutDateCustomized,
        history: state.history,
        favoriteExerciseIds: state.favoriteExerciseIds,
      }),
    },
  ),
);
