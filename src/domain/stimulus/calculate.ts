import type {
  MuscleCompletion,
  MuscleCompletionStatus,
  MuscleStimulus,
  SessionStimulus,
  StimulusModel,
  TrainingDays,
  WorkoutSession,
} from "../model/types";

function emptyMuscleStimulus(muscleId: string): MuscleStimulus {
  return { muscleId, ect: 0, contributions: [] };
}

export function calculateSessionStimulus(
  session: WorkoutSession,
  model: StimulusModel,
): SessionStimulus {
  const exerciseById = new Map(
    model.exercises.map((exercise) => [exercise.exercise_id, exercise]),
  );
  const muscles = Object.fromEntries(
    model.muscles.map((muscle) => [
      muscle.muscle_id,
      emptyMuscleStimulus(muscle.muscle_id),
    ]),
  );
  let totalWorkingSets = 0;

  for (const loggedExercise of session.exercises) {
    const exercise = exerciseById.get(loggedExercise.exerciseId);
    if (!exercise) continue;

    const workingSets = loggedExercise.sets.filter(
      (set) => set.completed && !set.isWarmup,
    ).length;
    totalWorkingSets += workingSets;

    if (workingSets === 0) continue;

    for (const [muscleId, coefficient] of Object.entries(
      exercise.ect_per_working_set,
    )) {
      const muscle = muscles[muscleId];
      if (!muscle) continue;
      const ect = workingSets * coefficient;
      muscle.ect += ect;
      muscle.contributions.push({
        exerciseId: exercise.exercise_id,
        exerciseName: exercise.name,
        workingSets,
        coefficient,
        ect,
      });
    }
  }

  return { modelVersion: model.model_version, muscles, totalWorkingSets };
}

export function combineSessionStimulus(
  sessions: WorkoutSession[],
  model: StimulusModel,
): SessionStimulus {
  const combined: SessionStimulus = {
    modelVersion: model.model_version,
    muscles: Object.fromEntries(
      model.muscles.map((muscle) => [
        muscle.muscle_id,
        emptyMuscleStimulus(muscle.muscle_id),
      ]),
    ),
    totalWorkingSets: 0,
  };

  for (const session of sessions) {
    const result = calculateSessionStimulus(session, model);
    combined.totalWorkingSets += result.totalWorkingSets;
    for (const muscleResult of Object.values(result.muscles)) {
      const target = combined.muscles[muscleResult.muscleId];
      if (!target) continue;
      target.ect += muscleResult.ect;
      target.contributions.push(...muscleResult.contributions);
    }
  }

  return combined;
}

export function getCompletionStatus(
  completionRatio: number,
): MuscleCompletionStatus {
  if (completionRatio < 0.2) return "minimal";
  if (completionRatio < 0.8) return "under";
  if (completionRatio <= 1.1) return "onTarget";
  return "over";
}

export function calculateWeeklyCompletion(
  sessions: WorkoutSession[],
  model: StimulusModel,
  trainingDays: TrainingDays,
): MuscleCompletion[] {
  const result = combineSessionStimulus(sessions, model);
  const targetKey = `${trainingDays}` as `${TrainingDays}`;

  return model.muscles.map((muscle) => {
    const stimulus =
      result.muscles[muscle.muscle_id] ?? emptyMuscleStimulus(muscle.muscle_id);
    const targetEct = muscle.weekly_targets_ect[targetKey];
    const completionRatio = targetEct > 0 ? stimulus.ect / targetEct : 0;

    return {
      ...stimulus,
      targetEct,
      completionRatio,
      displayRatio: Math.min(completionRatio, 1.5),
      status: getCompletionStatus(completionRatio),
    };
  });
}

export function startOfCurrentWeek(now = new Date()): Date {
  const date = new Date(now);
  const day = date.getDay();
  const daysSinceMonday = day === 0 ? 6 : day - 1;
  date.setDate(date.getDate() - daysSinceMonday);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function sessionsInCurrentWeek(
  sessions: WorkoutSession[],
  now = new Date(),
): WorkoutSession[] {
  const start = startOfCurrentWeek(now).getTime();
  return sessions.filter(
    (session) => new Date(session.startedAt).getTime() >= start,
  );
}
