import { sessionGuidelinesByMuscleId } from "../model/registry";
import type { SessionStimulus } from "../model/types";

export type SessionWarning = {
  muscleId: string;
  ect: number;
  softCapEct: number;
};

export function getSessionWarnings(
  stimulus: SessionStimulus,
): SessionWarning[] {
  return Object.values(stimulus.muscles)
    .flatMap((muscle) => {
      const guideline = sessionGuidelinesByMuscleId.get(muscle.muscleId);
      if (!guideline || muscle.ect <= guideline.sessionSoftCapEct) return [];
      return [
        {
          muscleId: muscle.muscleId,
          ect: muscle.ect,
          softCapEct: guideline.sessionSoftCapEct,
        },
      ];
    })
    .sort((a, b) => b.ect - b.softCapEct - (a.ect - a.softCapEct));
}
