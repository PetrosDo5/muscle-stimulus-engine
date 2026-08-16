# Muscle Stimulus Engine v0.1 — Codex Brief

Build a bodybuilding workout-planning application using the attached JSON dataset.

## Product scope
Target ordinary gym users training primarily for muscular hypertrophy. Do not model powerlifting, Olympic weightlifting, combat-sport conditioning, athletic performance, HR, HRV, RIR or fatigue in v0.1.

## Core rules
1. One full direct working-set equivalent equals 10 ECT.
2. For each logged exercise:
   muscle_ect = working_sets × exercise.ect_per_working_set[muscle_id]
3. Weight and repetitions are recorded for the user's progress history but do not change ECT in v0.1.
4. Warm-up sets must have is_warmup=true and contribute 0 ECT.
5. Select weekly muscle targets from weekly_targets_ect according to the user's planned training days per week.
6. Display weekly completion:
   completion_ratio = accumulated_muscle_ect / target_muscle_ect
7. Show every score transparently with an exercise-by-exercise contribution breakdown.
8. If one session exceeds the muscle's session soft cap, show a warning about excessive concentration. Do not delete or discount the ECT.
9. Store model_version with every computed result so coefficients can be versioned later.

## Minimum database entities
- muscles
- exercises
- exercise_muscle_coefficients
- weekly_targets
- users
- workout_plans
- workout_sessions
- workout_exercises
- sets

## Minimum screens
- Onboarding: training days/week
- Workout builder
- Live workout logger
- Weekly muscle dashboard
- Exercise progress/history
- Muscle score explanation drawer

## Important limitation
The coefficients are a research-informed product model, not experimentally validated exact physiological percentages. Present them as estimated training contribution scores and preserve the confidence field.
