import { z } from "zod";

const weeklyTargetsSchema = z.object({
  "1": z.number().nonnegative(),
  "2": z.number().nonnegative(),
  "3": z.number().nonnegative(),
  "4": z.number().nonnegative(),
  "5": z.number().nonnegative(),
  "6": z.number().nonnegative(),
});

const muscleSchema = z.object({
  muscle_id: z.string().min(1),
  name_gr: z.string().min(1),
  size_class: z.enum(["Large", "Regional", "Small"]),
  base_set_equiv_3_days: z.number().positive(),
  weekly_targets_ect: weeklyTargetsSchema,
});

const exerciseSchema = z.object({
  exercise_id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  subcategory: z.string().min(1),
  description: z.string().min(100),
  movement_pattern: z.string().min(1),
  equipment: z.string().min(1),
  confidence: z.enum(["Moderate", "Low-Moderate", "Low"]),
  notes: z.string(),
  ect_per_working_set: z.record(z.string(), z.number().nonnegative()),
});

export const stimulusModelSchema = z
  .object({
    model_version: z.string().min(1),
    unit: z.literal("ECT"),
    full_direct_set_equivalent: z.number().positive(),
    rules: z.object({
      weight_affects_ect: z.literal(false),
      reps_affect_ect: z.literal(false),
      logged_sets_assumed_working_sets: z.literal(true),
      warmup_sets_ect: z.literal(0),
    }),
    muscles: z.array(muscleSchema).min(1),
    exercises: z.array(exerciseSchema).min(1),
  })
  .superRefine((model, context) => {
    const muscleIds = new Set(model.muscles.map((muscle) => muscle.muscle_id));
    const exerciseIds = new Set<string>();

    for (const exercise of model.exercises) {
      if (exerciseIds.has(exercise.exercise_id)) {
        context.addIssue({
          code: "custom",
          message: `Duplicate exercise_id: ${exercise.exercise_id}`,
        });
      }
      exerciseIds.add(exercise.exercise_id);

      for (const muscleId of Object.keys(exercise.ect_per_working_set)) {
        if (!muscleIds.has(muscleId)) {
          context.addIssue({
            code: "custom",
            message: `${exercise.exercise_id} references unknown muscle ${muscleId}`,
          });
        }
      }
    }
  });
