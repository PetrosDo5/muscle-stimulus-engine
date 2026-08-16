import { router } from "expo-router";
import { useEffect, useMemo } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { AppText } from "@/components/typography";
import { WorkoutExerciseEditor } from "@/components/workout-exercise-editor";
import { colors } from "@/constants/colors";
import { getMuscleName } from "@/domain/model/names";
import { stimulusModel } from "@/domain/model/registry";
import { calculateSessionStimulus } from "@/domain/stimulus/calculate";
import { getSessionWarnings } from "@/domain/stimulus/warnings";
import { useAppStore } from "@/state/app-store";

export default function WorkoutScreen() {
  const workout = useAppStore((state) => state.currentWorkout);
  const prepareCurrentWorkoutDate = useAppStore(
    (state) => state.prepareCurrentWorkoutDate,
  );
  const setWorkoutStartedAt = useAppStore((state) => state.setWorkoutStartedAt);
  const dateConfirmed = useAppStore(
    (state) => state.currentWorkoutDateCustomized,
  );
  const finishWorkout = useAppStore((state) => state.finishWorkout);
  const dateReady = dateConfirmed || workout.exercises.length > 0;
  const stimulus = useMemo(
    () => calculateSessionStimulus(workout, stimulusModel),
    [workout],
  );
  const warnings = getSessionWarnings(stimulus);
  const activeMuscles = Object.values(stimulus.muscles)
    .filter((muscle) => muscle.ect > 0)
    .sort((a, b) => b.ect - a.ect);

  useEffect(() => {
    prepareCurrentWorkoutDate();
  }, [prepareCurrentWorkoutDate]);

  const startToday = () => {
    setWorkoutStartedAt(new Date().toISOString(), "current");
  };

  function finish() {
    const completed = finishWorkout();
    if (!completed) return;
    Alert.alert("Workout saved", "Your weekly progress is now up to date.");
    router.replace("/(tabs)/home");
  }

  if (!dateReady) {
    return (
      <Screen testID="workout-date-gate-screen">
        <PageHeader
          description="Start today in one tap. You can change the date or use a saved program instead."
          eyebrow="Workout"
          title="Start a workout"
        />

        <Card style={styles.todayCard}>
          <View style={styles.todayMark}>
            <AppText variant="heading" color={colors.accentInk}>
              +
            </AppText>
          </View>
          <View style={styles.todayCopy}>
            <AppText variant="title">{"Today's workout"}</AppText>
            <AppText color={colors.mutedStrong}>
              {new Date(workout.startedAt).toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </AppText>
          </View>
          <Button
            label="Start workout"
            onPress={startToday}
            testID="start-today-workout"
          />
        </Card>

        <Card style={styles.otherOptions}>
          <AppText variant="heading">Other options</AppText>
          <Button
            label="Choose another date"
            onPress={() =>
              router.push({
                pathname: "/workout-date-time",
                params: { target: "current" },
              })
            }
            variant="secondary"
          />
          <Button
            label="Use a saved program"
            onPress={() => router.push("/programs")}
            variant="ghost"
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen testID="workout-screen">
      <PageHeader
        description="Add exercises, log your sets, then save the workout."
        eyebrow="Workout"
        title="Your workout"
      />

      <Card
        onPress={() =>
          router.push({
            pathname: "/workout-date-time",
            params: { target: "current" },
          })
        }
        style={styles.dateCard}
      >
        <View style={styles.dateCopy}>
          <AppText variant="caption" color={colors.accent}>
            WORKOUT DATE
          </AppText>
          <AppText variant="heading">
            {new Date(workout.startedAt).toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </AppText>
        </View>
        <AppText variant="label" color={colors.accent}>
          Change →
        </AppText>
      </Card>

      <SectionHeader
        detail={`${workout.exercises.length} added`}
        title="Exercises"
      />
      {workout.exercises.length === 0 ? (
        <Card style={styles.emptyWorkout}>
          <View style={styles.emptyMark}>
            <AppText variant="title" color={colors.accent}>
              +
            </AppText>
          </View>
          <AppText variant="heading">Add your first exercise</AppText>
          <AppText color={colors.mutedStrong}>
            Search the exercise list and choose what you are training today.
          </AppText>
          <Button
            label="Add exercise"
            onPress={() => router.push("/exercise-picker")}
          />
        </Card>
      ) : (
        <>
          <View style={styles.exerciseList}>
            {workout.exercises.map((exercise) => (
              <WorkoutExerciseEditor exercise={exercise} key={exercise.id} />
            ))}
          </View>
          <Button
            label="+ Add another exercise"
            onPress={() => router.push("/exercise-picker")}
            variant="secondary"
          />
        </>
      )}

      <Button
        disabled={workout.exercises.length === 0}
        label="Finish workout"
        onPress={finish}
        style={styles.finishButton}
      />

      {activeMuscles.length > 0 ? (
        <>
          <SectionHeader
            description="A simple summary based on the working sets you completed."
            detail={`${stimulus.totalWorkingSets} working sets`}
            title="Workout summary"
          />
          <ScrollView
            contentContainerStyle={styles.stimulusStrip}
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            {activeMuscles.slice(0, 8).map((muscle) => (
              <Card key={muscle.muscleId} style={styles.stimulusCard}>
                <AppText variant="caption">
                  {getMuscleName(muscle.muscleId)}
                </AppText>
                <AppText variant="title" color={colors.accent}>
                  {Math.round(muscle.ect)}
                </AppText>
                <AppText variant="caption">stimulus points</AppText>
              </Card>
            ))}
          </ScrollView>
        </>
      ) : null}

      {warnings.length > 0 ? (
        <Card style={styles.warningCard}>
          <AppText variant="label" color={colors.amber}>
            HIGH STIMULUS IN THIS WORKOUT
          </AppText>
          {warnings.slice(0, 3).map((warning) => (
            <AppText key={warning.muscleId} variant="caption">
              {getMuscleName(warning.muscleId)} is above the usual
              single-workout guidance level.
            </AppText>
          ))}
          <AppText variant="caption" color={colors.muted}>
            This is a planning reminder, not a safety or injury warning.
          </AppText>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  todayCard: {
    gap: 18,
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  todayMark: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  todayCopy: { gap: 5 },
  otherOptions: { gap: 10, marginTop: 14 },
  dateCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 4,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  dateCopy: { flex: 1, gap: 3 },
  emptyWorkout: { alignItems: "flex-start", gap: 12 },
  emptyMark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  exerciseList: { gap: 12, marginBottom: 12 },
  finishButton: { marginTop: 10 },
  stimulusStrip: { gap: 9, paddingBottom: 8 },
  stimulusCard: { width: 154, padding: 15, gap: 3 },
  warningCard: {
    marginTop: 14,
    backgroundColor: colors.amberSoft,
    borderColor: "#5A4022",
    gap: 6,
  },
});
