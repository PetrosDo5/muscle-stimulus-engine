import type {
  MuscleCompletion,
  StimulusModel,
  TrainingDays,
  WorkoutSession,
} from "@/domain/model/types";
import {
  calculateSessionStimulus,
  calculateWeeklyCompletion,
  combineSessionStimulus,
  startOfCurrentWeek,
} from "@/domain/stimulus/calculate";

export type TrainingTotals = {
  sessions: number;
  workingSets: number;
  weightedSets: number;
  volumeKgReps: number;
};

export type TrainingPeriod = {
  start: Date;
  end: Date;
  totals: TrainingTotals;
};

export type PeriodComparison = {
  current: TrainingPeriod;
  previous: TrainingPeriod;
};

export type WeeklyTrendPoint = TrainingPeriod & {
  isCurrentWeek: boolean;
};

export type MusclePeriodComparison = {
  muscleId: string;
  currentEct: number;
  previousEct: number;
  deltaEct: number;
};

function shiftCalendarDays(value: Date, amount: number): Date {
  const shifted = new Date(value);
  shifted.setDate(shifted.getDate() + amount);
  return shifted;
}

function sessionsBetween(
  history: WorkoutSession[],
  start: Date,
  end: Date,
): WorkoutSession[] {
  const startTime = start.getTime();
  const endTime = end.getTime();
  return history.filter((session) => {
    const timestamp = new Date(session.startedAt).getTime();
    return timestamp >= startTime && timestamp < endTime;
  });
}

export function calculateTrainingTotals(
  sessions: WorkoutSession[],
  model: StimulusModel,
): TrainingTotals {
  let workingSets = 0;
  let weightedSets = 0;
  let volumeKgReps = 0;

  for (const session of sessions) {
    workingSets += calculateSessionStimulus(session, model).totalWorkingSets;
    for (const exercise of session.exercises) {
      for (const set of exercise.sets) {
        if (!set.completed || set.isWarmup) continue;
        if (
          set.weightKg === null ||
          set.reps === null ||
          set.weightKg <= 0 ||
          set.reps <= 0
        ) {
          continue;
        }
        weightedSets += 1;
        volumeKgReps += set.weightKg * set.reps;
      }
    }
  }

  return {
    sessions: sessions.length,
    workingSets,
    weightedSets,
    volumeKgReps,
  };
}

function createPeriod(
  history: WorkoutSession[],
  model: StimulusModel,
  start: Date,
  end: Date,
): TrainingPeriod {
  return {
    start,
    end,
    totals: calculateTrainingTotals(
      sessionsBetween(history, start, end),
      model,
    ),
  };
}

export function buildWeekToDateComparison(
  history: WorkoutSession[],
  model: StimulusModel,
  now = new Date(),
): PeriodComparison {
  const currentStart = startOfCurrentWeek(now);
  const previousStart = shiftCalendarDays(currentStart, -7);
  const previousEnd = shiftCalendarDays(now, -7);

  return {
    current: createPeriod(history, model, currentStart, now),
    previous: createPeriod(history, model, previousStart, previousEnd),
  };
}

export function buildMonthToDateComparison(
  history: WorkoutSession[],
  model: StimulusModel,
  now = new Date(),
): PeriodComparison {
  const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const previousStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const previousMonthLastDay = new Date(
    now.getFullYear(),
    now.getMonth(),
    0,
  ).getDate();
  const comparableDay = Math.min(now.getDate(), previousMonthLastDay);
  const previousEnd = new Date(
    previousStart.getFullYear(),
    previousStart.getMonth(),
    comparableDay,
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
    now.getMilliseconds(),
  );

  return {
    current: createPeriod(history, model, currentStart, now),
    previous: createPeriod(history, model, previousStart, previousEnd),
  };
}

export function buildWeeklyTrend(
  history: WorkoutSession[],
  model: StimulusModel,
  weekCount: 4 | 8 | 12,
  now = new Date(),
): WeeklyTrendPoint[] {
  const currentWeekStart = startOfCurrentWeek(now);
  return Array.from({ length: weekCount }, (_, index) => {
    const weeksAgo = weekCount - index - 1;
    const start = shiftCalendarDays(currentWeekStart, -7 * weeksAgo);
    const nextWeek = shiftCalendarDays(start, 7);
    const isCurrentWeek = weeksAgo === 0;
    const end = isCurrentWeek ? now : nextWeek;
    return {
      ...createPeriod(history, model, start, end),
      isCurrentWeek,
    };
  });
}

export function buildCompletedWeekAverage(
  history: WorkoutSession[],
  model: StimulusModel,
  weekCount: 4 | 8 | 12,
  now = new Date(),
): TrainingTotals {
  const currentWeekStart = startOfCurrentWeek(now);
  const totals = Array.from({ length: weekCount }, (_, index) => {
    const end = shiftCalendarDays(currentWeekStart, -7 * index);
    const start = shiftCalendarDays(end, -7);
    return createPeriod(history, model, start, end).totals;
  });

  return {
    sessions: totals.reduce((sum, item) => sum + item.sessions, 0) / weekCount,
    workingSets:
      totals.reduce((sum, item) => sum + item.workingSets, 0) / weekCount,
    weightedSets:
      totals.reduce((sum, item) => sum + item.weightedSets, 0) / weekCount,
    volumeKgReps:
      totals.reduce((sum, item) => sum + item.volumeKgReps, 0) / weekCount,
  };
}

export function compareWeekToDateMuscleStimulus(
  history: WorkoutSession[],
  model: StimulusModel,
  now = new Date(),
): MusclePeriodComparison[] {
  const comparison = buildWeekToDateComparison(history, model, now);
  const current = combineSessionStimulus(
    sessionsBetween(history, comparison.current.start, comparison.current.end),
    model,
  );
  const previous = combineSessionStimulus(
    sessionsBetween(
      history,
      comparison.previous.start,
      comparison.previous.end,
    ),
    model,
  );

  return model.muscles.map((muscle) => {
    const currentEct = current.muscles[muscle.muscle_id]?.ect ?? 0;
    const previousEct = previous.muscles[muscle.muscle_id]?.ect ?? 0;
    return {
      muscleId: muscle.muscle_id,
      currentEct,
      previousEct,
      deltaEct: currentEct - previousEct,
    };
  });
}

export function calculateCurrentWeekCoverage(
  history: WorkoutSession[],
  model: StimulusModel,
  trainingDays: TrainingDays,
  now = new Date(),
): MuscleCompletion[] {
  const start = startOfCurrentWeek(now);
  return calculateWeeklyCompletion(
    sessionsBetween(history, start, now),
    model,
    trainingDays,
  );
}

export function formatPeriodDayRange(period: TrainingPeriod): string {
  const inclusiveEnd = new Date(
    Math.max(period.start.getTime(), period.end.getTime() - 1),
  );
  const start = period.start.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  const end = inclusiveEnd.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return start === end ? start : `${start}–${end}`;
}

export function percentageChange(
  current: number,
  previous: number,
): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}
