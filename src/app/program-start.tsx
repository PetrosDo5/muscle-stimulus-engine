import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { StatusPill } from "@/components/status-pill";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { exercisesById } from "@/domain/model/registry";
import { canUseExercise } from "@/features/access/access-control";
import {
  loadProgram,
  type ProgramDay,
  type WorkoutProgram,
} from "@/services/supabase/programs";
import { useAppStore } from "@/state/app-store";

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default function ProgramStartScreen() {
  const params = useLocalSearchParams<{
    programId?: string | string[];
    dayId?: string | string[];
    startedAt?: string | string[];
  }>();
  const programId = firstParam(params.programId);
  const dayId = firstParam(params.dayId);
  const startedAt = firstParam(params.startedAt);
  const [program, setProgram] = useState<WorkoutProgram | null>(null);
  const [day, setDay] = useState<ProgramDay | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const access = useAppStore((state) => state.access);
  const catalog = useAppStore((state) => state.exerciseAccessCatalog);
  const currentWorkout = useAppStore((state) => state.currentWorkout);
  const startWorkoutFromPlan = useAppStore(
    (state) => state.startWorkoutFromPlan,
  );
  const hasDraft = currentWorkout.exercises.length > 0;

  const availableExerciseIds = useMemo(
    () =>
      new Set(
        day?.exercises
          .filter((item) => canUseExercise(access, catalog, item.exerciseId))
          .map((item) => item.id) ?? [],
      ),
    [access, catalog, day],
  );

  const load = useCallback(async () => {
    if (!programId || !dayId) {
      setError("This program day could not be identified.");
      setLoading(false);
      return;
    }
    setError("");
    try {
      const nextProgram = await loadProgram(programId);
      const nextDay = nextProgram.days.find((item) => item.id === dayId);
      if (!nextDay) throw new Error("This training day no longer exists.");
      setProgram(nextProgram);
      setDay(nextDay);
      setSelectedIds(
        nextDay.exercises
          .filter((item) => canUseExercise(access, catalog, item.exerciseId))
          .map((item) => item.id),
      );
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "The workout preview could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [access, catalog, dayId, programId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const selectedExercises = useMemo(
    () =>
      day?.exercises.filter(
        (exercise) =>
          selectedIds.includes(exercise.id) &&
          availableExerciseIds.has(exercise.id),
      ) ?? [],
    [availableExerciseIds, day, selectedIds],
  );

  const toggleExercise = (id: string) => {
    if (!availableExerciseIds.has(id)) return;
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const changeDate = () => {
    if (!programId || !dayId) return;
    router.replace({
      pathname: "/workout-date-time",
      params: { target: "current", programId, dayId },
    });
  };

  const startWorkout = () => {
    setError("");
    const started = startWorkoutFromPlan(
      selectedExercises.map((exercise) => ({
        exerciseId: exercise.exerciseId,
        prescribedSets: exercise.prescribedSets,
        notes: exercise.notes,
      })),
      { replace: hasDraft, startedAt },
    );
    if (!started) {
      setError(
        "The workout was not changed. Check the selected date and exercise access, then try again.",
      );
      return;
    }
    router.replace("/(tabs)/workout");
  };

  const selectedDate = new Date(startedAt);
  const validSelectedDate = !Number.isNaN(selectedDate.getTime());

  return (
    <Screen testID="program-start-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Back to program
        </AppText>
      </Pressable>

      <PageHeader
        badge="Step 2 of 2"
        description="Review today's exact session. Remove anything you do not want; no exercise is added until you confirm below."
        eyebrow="Workout preview"
        title="Does this session look right?"
      />

      {loading ? (
        <Card style={styles.messageCard}>
          <AppText variant="heading">Building your preview…</AppText>
        </Card>
      ) : error && !day ? (
        <Card style={styles.errorCard}>
          <AppText variant="heading">Preview unavailable</AppText>
          <AppText color={colors.mutedStrong}>{error}</AppText>
          <Button
            label="Back to programs"
            onPress={() => router.replace("/programs")}
          />
        </Card>
      ) : day && program ? (
        <>
          <Card style={styles.sessionCard}>
            <View style={styles.sessionTop}>
              <View style={styles.copy}>
                <AppText variant="caption" color={colors.accent}>
                  {program.name.toUpperCase()}
                </AppText>
                <AppText variant="title">{day.name}</AppText>
              </View>
              <StatusPill
                compact
                label={`${selectedExercises.length} selected`}
              />
            </View>
            {validSelectedDate ? (
              <View style={styles.dateRow}>
                <View style={styles.copy}>
                  <AppText variant="caption">WORKOUT DATE & TIME</AppText>
                  <AppText variant="label">
                    {selectedDate.toLocaleString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </AppText>
                </View>
                <Pressable hitSlop={8} onPress={changeDate}>
                  <AppText variant="label" color={colors.accent}>
                    Change
                  </AppText>
                </Pressable>
              </View>
            ) : (
              <View style={styles.dateRow}>
                <AppText color={colors.amber}>
                  Choose a date before starting this workout.
                </AppText>
                <Button
                  label="Choose date"
                  onPress={changeDate}
                  variant="secondary"
                />
              </View>
            )}
          </Card>

          <ExplainerCard
            eyebrow="Nothing added yet"
            title="You stay in control"
            description="Tap an exercise to include or remove it. You can still change sets and add other exercises after the workout starts."
            symbol="✓"
          />

          {hasDraft ? (
            <ExplainerCard
              eyebrow="Open draft detected"
              title="Starting this will replace your current draft"
              description={`Your open draft has ${currentWorkout.exercises.length} exercise${currentWorkout.exercises.length === 1 ? "" : "s"}. Completed workouts and history will not be touched.`}
              symbol="!"
              tone="amber"
            />
          ) : null}

          {error ? (
            <Card style={styles.errorCard}>
              <AppText variant="label" color={colors.red}>
                WORKOUT NOT STARTED
              </AppText>
              <AppText>{error}</AppText>
            </Card>
          ) : null}

          <View style={styles.exerciseList}>
            {day.exercises.map((plannedExercise, index) => {
              const exercise = exercisesById.get(plannedExercise.exerciseId);
              const available = availableExerciseIds.has(plannedExercise.id);
              const selected = selectedIds.includes(plannedExercise.id);
              return (
                <Card
                  key={plannedExercise.id}
                  onPress={
                    available
                      ? () => toggleExercise(plannedExercise.id)
                      : undefined
                  }
                  style={[
                    styles.exerciseCard,
                    selected ? styles.exerciseSelected : styles.exerciseSkipped,
                    !available ? styles.exerciseLocked : {},
                  ]}
                >
                  <View style={styles.exerciseTop}>
                    <View
                      style={[
                        styles.check,
                        selected ? styles.checkSelected : null,
                      ]}
                    >
                      <AppText
                        variant="label"
                        color={selected ? colors.accentInk : colors.muted}
                      >
                        {selected ? "✓" : index + 1}
                      </AppText>
                    </View>
                    <View style={styles.copy}>
                      <AppText variant="heading">
                        {exercise?.name ?? plannedExercise.exerciseId}
                      </AppText>
                      <AppText variant="caption" color={colors.muted}>
                        {exercise
                          ? `${exercise.category} · ${exercise.subcategory}`
                          : `Model ${plannedExercise.modelVersion}`}
                      </AppText>
                    </View>
                    <StatusPill
                      compact
                      color={
                        !available
                          ? colors.amber
                          : selected
                            ? colors.accent
                            : colors.muted
                      }
                      label={
                        !available
                          ? "Unavailable"
                          : selected
                            ? `${plannedExercise.prescribedSets} sets`
                            : "Skipped"
                      }
                    />
                  </View>
                  {exercise?.description ? (
                    <AppText color={colors.mutedStrong}>
                      {exercise.description}
                    </AppText>
                  ) : null}
                </Card>
              );
            })}
          </View>

          <Card style={styles.confirmCard}>
            <AppText variant="heading">
              Ready with {selectedExercises.length} exercise
              {selectedExercises.length === 1 ? "" : "s"}?
            </AppText>
            <AppText color={colors.mutedStrong}>
              This creates the workout with the prescribed sets. It is saved to
              history only when you finish it.
            </AppText>
            <Button
              disabled={!validSelectedDate || selectedExercises.length === 0}
              label={
                hasDraft
                  ? "Replace draft & start workout"
                  : "Confirm exercises & start workout"
              }
              onPress={startWorkout}
              testID="confirm-program-workout"
            />
            <Button
              label="Not today"
              onPress={() => router.back()}
              variant="ghost"
            />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  messageCard: { gap: 8 },
  sessionCard: {
    gap: 16,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  sessionTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.borderStrong,
  },
  copy: { flex: 1, gap: 4 },
  exerciseList: { gap: 10 },
  exerciseCard: { gap: 11 },
  exerciseSelected: {
    backgroundColor: colors.surfaceSoft,
    borderColor: colors.borderStrong,
  },
  exerciseSkipped: { opacity: 0.72 },
  exerciseLocked: { backgroundColor: colors.amberSoft },
  exerciseTop: { flexDirection: "row", alignItems: "center", gap: 11 },
  check: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surfaceRaised,
  },
  checkSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  confirmCard: { gap: 12, marginTop: 8 },
  errorCard: {
    gap: 10,
    backgroundColor: colors.redSoft,
    borderColor: "#663031",
  },
});
