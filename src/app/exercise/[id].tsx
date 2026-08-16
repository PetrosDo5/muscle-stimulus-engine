import { router, useLocalSearchParams } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { PremiumBadge } from "@/components/access-gates";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { getMuscleName } from "@/domain/model/names";
import { exercisesById, stimulusModel } from "@/domain/model/registry";
import { displayWeight } from "@/lib/units";
import { canUseExercise } from "@/features/access/access-control";
import { useAppStore } from "@/state/app-store";

export default function ExerciseDetailScreen() {
  const { id, target } = useLocalSearchParams<{
    id: string;
    target?: string;
  }>();
  const history = useAppStore((state) => state.history);
  const units = useAppStore((state) => state.profile.units);
  const favorites = useAppStore((state) => state.favoriteExerciseIds);
  const toggleFavorite = useAppStore((state) => state.toggleFavorite);
  const addExercise = useAppStore((state) => state.addExercise);
  const currentWorkout = useAppStore((state) => state.currentWorkout);
  const currentWorkoutDateCustomized = useAppStore(
    (state) => state.currentWorkoutDateCustomized,
  );
  const access = useAppStore((state) => state.access);
  const exerciseAccessCatalog = useAppStore(
    (state) => state.exerciseAccessCatalog,
  );
  const editingWorkout = useAppStore((state) => state.editingWorkout);
  const exercise = id ? exercisesById.get(id) : undefined;

  if (!exercise) {
    return (
      <Screen>
        <AppText variant="title">Exercise not found</AppText>
      </Screen>
    );
  }

  const performances = history
    .flatMap((workout) =>
      workout.exercises
        .filter((logged) => logged.exerciseId === exercise.exercise_id)
        .flatMap((logged) =>
          logged.sets
            .filter((set) => set.completed && !set.isWarmup)
            .map((set) => ({ ...set, date: workout.startedAt })),
        ),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const maxWeight = performances.reduce<number | null>(
    (maximum, set) =>
      set.weightKg === null
        ? maximum
        : Math.max(maximum ?? set.weightKg, set.weightKg),
    null,
  );
  const coefficients = Object.entries(exercise.ect_per_working_set).sort(
    ([, a], [, b]) => b - a,
  );
  const exerciseId = exercise.exercise_id;
  const exerciseAccess = exerciseAccessCatalog[exerciseId];
  const usable = canUseExercise(access, exerciseAccessCatalog, exerciseId);
  const favorite = favorites.includes(exerciseId);

  function addToWorkout() {
    if (!usable) {
      if (exerciseAccess?.isActive) router.push("/subscription");
      return;
    }
    if (target === "editing" && editingWorkout) {
      addExercise(exerciseId, "editing");
      router.dismissTo({
        pathname: "/history/[id]",
        params: { id: editingWorkout.id },
      });
      return;
    }
    if (
      currentWorkout.exercises.length === 0 &&
      !currentWorkoutDateCustomized
    ) {
      router.replace({
        pathname: "/workout-date-time",
        params: { target: "current", exerciseId },
      });
      return;
    }
    addExercise(exerciseId, "current");
    router.replace("/(tabs)/workout");
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <AppText color={colors.muted}>← Back</AppText>
      </Pressable>

      <View style={styles.heading}>
        <View style={styles.headingCopy}>
          <AppText variant="caption" color={colors.accent}>
            {exercise.category.toUpperCase()} /{" "}
            {exercise.subcategory.toUpperCase()} ·{" "}
            {exercise.confidence.toUpperCase()} CONFIDENCE
          </AppText>
          <AppText variant="title">{exercise.name}</AppText>
          <AppText color={colors.muted}>
            {exercise.equipment} · {exercise.movement_pattern}
          </AppText>
        </View>
        <Pressable
          accessibilityLabel={
            favorite ? "Remove from favorites" : "Add to favorites"
          }
          onPress={() => toggleFavorite(exercise.exercise_id)}
          style={styles.favorite}
        >
          <AppText
            variant="heading"
            color={favorite ? colors.lime : colors.muted}
          >
            {favorite ? "★" : "☆"}
          </AppText>
        </Pressable>
      </View>

      <Card style={styles.descriptionCard}>
        <AppText variant="caption" color={colors.accent}>
          HOW TO PERFORM
        </AppText>
        <AppText>{exercise.description}</AppText>
      </Card>

      {!usable ? (
        <Card style={styles.accessCard}>
          {exerciseAccess?.isActive ? <PremiumBadge label="PREMIUM" /> : null}
          <AppText variant="heading">
            {exerciseAccess?.isActive
              ? "This exercise requires Premium."
              : "This exercise is currently inactive."}
          </AppText>
          <AppText color={colors.muted}>
            Existing workout records remain visible, but this exercise cannot be
            added to a new workout right now.
          </AppText>
        </Card>
      ) : null}

      <Button
        disabled={!usable && !exerciseAccess?.isActive}
        label={
          usable
            ? target === "editing"
              ? "Add to saved workout"
              : "Add to workout"
            : exerciseAccess?.isActive
              ? "Unlock with Premium"
              : "Exercise unavailable"
        }
        onPress={addToWorkout}
      />

      <SectionHeader title="ECT per working set" />
      <Card style={styles.coefficients}>
        {coefficients.map(([muscleId, coefficient], index) => (
          <View key={muscleId}>
            <View style={styles.coefficientRow}>
              <View>
                <AppText variant="label">{getMuscleName(muscleId)}</AppText>
                <AppText variant="caption">
                  {coefficient === 10
                    ? "Primary contribution"
                    : "Fractional contribution"}
                </AppText>
              </View>
              <AppText variant="heading" color={colors.accent}>
                {coefficient} ECT
              </AppText>
            </View>
            {index < coefficients.length - 1 ? (
              <View style={styles.rule} />
            ) : null}
          </View>
        ))}
      </Card>

      <SectionHeader title="Progress history" />
      <View style={styles.metrics}>
        <Card style={styles.metricCard}>
          <AppText variant="caption">PERSONAL RECORD</AppText>
          <AppText variant="title">
            {maxWeight === null
              ? "—"
              : `${displayWeight(maxWeight, units)} ${units}`}
          </AppText>
        </Card>
        <Card style={styles.metricCard}>
          <AppText variant="caption">WORKING SETS</AppText>
          <AppText variant="title">{performances.length}</AppText>
        </Card>
      </View>

      {performances.length === 0 ? (
        <Card style={styles.empty}>
          <AppText variant="heading">No history yet</AppText>
          <AppText color={colors.muted}>
            Finish a workout to build weight and set history.
          </AppText>
        </Card>
      ) : (
        performances.slice(0, 8).map((performance) => (
          <Card
            key={`${performance.id}-${performance.date}`}
            style={styles.performance}
          >
            <View>
              <AppText variant="label">
                {new Date(performance.date).toLocaleDateString()}
              </AppText>
              <AppText variant="caption">Completed working set</AppText>
            </View>
            <AppText variant="heading">
              {performance.weightKg === null
                ? "—"
                : displayWeight(performance.weightKg, units)}{" "}
              {performance.weightKg === null ? "" : units} ×{" "}
              {performance.reps ?? "—"}
            </AppText>
          </Card>
        ))
      )}

      <Card style={styles.modelNote}>
        <AppText variant="caption" color={colors.amber}>
          MODEL TRANSPARENCY
        </AppText>
        <AppText>
          Weight and reps are progress records. In model{" "}
          {stimulusModel.model_version}, only completed working sets multiply
          the coefficients above.
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: "flex-start", marginBottom: 20 },
  heading: { flexDirection: "row", gap: 14, marginBottom: 22 },
  headingCopy: { flex: 1, gap: 4 },
  favorite: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  descriptionCard: { gap: 8, marginBottom: 16 },
  accessCard: {
    gap: 8,
    marginBottom: 16,
    backgroundColor: "#211B13",
    borderColor: "#4D3C22",
  },
  coefficients: { gap: 12 },
  coefficientRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  rule: { height: 1, backgroundColor: colors.border, marginTop: 12 },
  metrics: { flexDirection: "row", gap: 10, marginBottom: 10 },
  metricCard: { flex: 1, gap: 6 },
  empty: { gap: 6 },
  performance: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  modelNote: {
    marginTop: 18,
    gap: 7,
    backgroundColor: "#211B13",
    borderColor: "#4D3C22",
  },
});
