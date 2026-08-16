import rawModel from "../../../assets/data/model-v0.4.json";
import rawSessionGuidelines from "../../../assets/data/session-guidelines-v0.4.json";
import { stimulusModelSchema } from "./schema";
import type { SessionGuideline, StimulusModel } from "./types";

export const stimulusModel = stimulusModelSchema.parse(
  rawModel,
) as StimulusModel;

export const sessionGuidelines = rawSessionGuidelines as SessionGuideline[];

export const exercisesById = new Map(
  stimulusModel.exercises.map((exercise) => [exercise.exercise_id, exercise]),
);

export const musclesById = new Map(
  stimulusModel.muscles.map((muscle) => [muscle.muscle_id, muscle]),
);

export const sessionGuidelinesByMuscleId = new Map(
  sessionGuidelines.map((guideline) => [guideline.muscleId, guideline]),
);
