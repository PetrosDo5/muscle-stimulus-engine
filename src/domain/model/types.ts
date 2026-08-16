export type TrainingDays = 1 | 2 | 3 | 4 | 5 | 6;

export type WeeklyTargetsEct = Record<`${TrainingDays}`, number>;

export type Muscle = {
  muscle_id: string;
  name_gr: string;
  size_class: "Large" | "Regional" | "Small";
  base_set_equiv_3_days: number;
  weekly_targets_ect: WeeklyTargetsEct;
};

export type Exercise = {
  exercise_id: string;
  name: string;
  category: string;
  subcategory: string;
  description: string;
  movement_pattern: string;
  equipment: string;
  confidence: "Moderate" | "Low-Moderate" | "Low";
  notes: string;
  ect_per_working_set: Record<string, number>;
};

export type StimulusModel = {
  model_version: string;
  unit: "ECT";
  full_direct_set_equivalent: number;
  rules: {
    weight_affects_ect: false;
    reps_affect_ect: false;
    logged_sets_assumed_working_sets: true;
    warmup_sets_ect: 0;
  };
  muscles: Muscle[];
  exercises: Exercise[];
};

export type SessionGuideline = {
  muscleId: string;
  sessionMinEct: number;
  sessionSoftCapEct: number;
};

export type LoggedSet = {
  id: string;
  reps: number | null;
  weightKg: number | null;
  isWarmup: boolean;
  completed: boolean;
};

export type LoggedExercise = {
  id: string;
  exerciseId: string;
  notes: string;
  sets: LoggedSet[];
};

export type WorkoutSession = {
  id: string;
  startedAt: string;
  completedAt: string | null;
  modelVersion: string;
  exercises: LoggedExercise[];
};

export type MuscleContribution = {
  exerciseId: string;
  exerciseName: string;
  workingSets: number;
  coefficient: number;
  ect: number;
};

export type MuscleStimulus = {
  muscleId: string;
  ect: number;
  contributions: MuscleContribution[];
};

export type SessionStimulus = {
  modelVersion: string;
  muscles: Record<string, MuscleStimulus>;
  totalWorkingSets: number;
};

export type MuscleCompletionStatus = "minimal" | "under" | "onTarget" | "over";

export type MuscleCompletion = MuscleStimulus & {
  targetEct: number;
  completionRatio: number;
  displayRatio: number;
  status: MuscleCompletionStatus;
};
