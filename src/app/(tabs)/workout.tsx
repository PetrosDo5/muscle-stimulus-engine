import { router } from "expo-router";
import { useEffect, useMemo } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { StatusPill } from "@/components/status-pill";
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

  function finish() {
    const completed = finishWorkout();
    if (!completed) return;
    Alert.alert(
      "Workout saved",
      "Your weekly muscle dashboard has been updated.",
    );
    router.replace("/(tabs)/home");
  }

  if (!dateReady) {
    return (
      <Screen testID="workout-date-gate-screen">
        <PageHeader
          badge="Start workout"
          description="Use a saved program for a ready-made session, or build today's workout yourself. Either way, you confirm the date before exercises are added."
          eyebrow="New workout"
          title="How do you want to train today?"
        />

        <ExplainerCard
          description="Pick a saved training day, confirm its date, then review every suggested exercise before the workout is created."
          eyebrow="Recommended"
          symbol="✓"
          title="Start from a program"
        >
          <Button
            label="Choose a program"
            onPress={() => router.push("/programs")}
          />
        </ExplainerCard>

        <Card style={styles.manualCard}>
          <AppText variant="heading">Build it myself</AppText>
          <AppText color={colors.mutedStrong}>
            Start with an empty workout. Today and the current time are ready,
            but you can change them before adding exercises.
          </AppText>
          <View style={styles.suggestedDate}>
            <AppText variant="caption" color={colors.amber}>
              SUGGESTED ·{" "}
              {new Date(workout.startedAt).toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}{" "}
              ·{" "}
              {new Date(workout.startedAt).toLocaleTimeString(undefined, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </AppText>
          </View>
          <Button
            label="Choose date & build workout"
            onPress={() =>
              router.push({
                pathname: "/workout-date-time",
                params: { target: "current" },
              })
            }
            variant="secondary"
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen testID="workout-screen">
      <PageHeader
        badge="Live draft"
        description="Add what you actually performed. Your muscle stimulus preview updates instantly, and nothing is saved to history until you finish."
        eyebrow="Step 2 of 2 · Log exercises"
        title="Build your workout, one set at a time."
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
            SAVED TO YOUR CALENDAR AS
          </AppText>
          <AppText variant="heading">
            {new Date(workout.startedAt).toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </AppText>
          <AppText variant="caption">
            {new Date(workout.startedAt).toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </AppText>
        </View>
        <AppText variant="label" color={colors.accent}>
          Change →
        </AppText>
      </Card>

      <SectionHeader
        description="A live preview of where completed working sets are contributing in this workout."
        eyebrow="Live preview"
        title="Muscle stimulus"
        detail={`${stimulus.totalWorkingSets} working sets`}
      />
      {activeMuscles.length > 0 ? (
        <>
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
                <AppText variant="caption">stimulus points · ECT</AppText>
              </Card>
            ))}
          </ScrollView>
          <StatusPill
            color={colors.accent}
            label="Updates as you edit completed working sets"
          />
        </>
      ) : (
        <ExplainerCard
          description="Add an exercise and three editable working sets will be prepared. Warm-ups can be added separately and never count toward stimulus."
          symbol="+"
          title="Your live preview starts here"
          tone="blue"
        />
      )}

      {warnings.length > 0 ? (
        <Card style={styles.warningCard}>
          <AppText variant="label" color={colors.amber}>
            HIGH SINGLE-SESSION STIMULUS
          </AppText>
          {warnings.slice(0, 3).map((warning) => (
            <AppText key={warning.muscleId} variant="caption">
              {getMuscleName(warning.muscleId)} has {Math.round(warning.ect)}{" "}
              stimulus points, above the {warning.softCapEct}-point session
              guidance level.
            </AppText>
          ))}
          <AppText variant="caption" color={colors.muted}>
            This is a planning reminder, not a safety or injury warning. No
            stimulus was removed from the calculation.
          </AppText>
        </Card>
      ) : null}

      <SectionHeader
        description="Open an exercise to edit sets, reps, weight, warm-ups, and notes."
        title="Exercises"
        detail={`${workout.exercises.length} added`}
      />
      <View style={styles.exerciseList}>
        {workout.exercises.map((exercise) => (
          <WorkoutExerciseEditor exercise={exercise} key={exercise.id} />
        ))}
      </View>

      <Button
        label="+ Add exercise"
        onPress={() => router.push("/exercise-picker")}
        variant="secondary"
      />
      <Button
        disabled={workout.exercises.length === 0}
        label="Finish & save workout"
        onPress={finish}
        style={styles.finishButton}
      />
      <ExplainerCard
        description={`Weight and reps are stored for progress only. They do not change stimulus score in model ${stimulusModel.model_version}.`}
        symbol="i"
        title="Why the score may stay the same"
        tone="neutral"
      >
        <Button
          label="Learn how scoring works"
          onPress={() => router.push("/guide")}
          variant="ghost"
        />
      </ExplainerCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  manualCard: { gap: 11 },
  suggestedDate: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.amberSoft,
  },
  dateCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 14,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  dateCopy: { flex: 1, gap: 3 },
  stimulusStrip: { gap: 9, paddingBottom: 8 },
  stimulusCard: { width: 154, padding: 15, gap: 3 },
  warningCard: {
    marginTop: 14,
    backgroundColor: colors.amberSoft,
    borderColor: "#5A4022",
    gap: 6,
  },
  exerciseList: { gap: 12, marginBottom: 12 },
  finishButton: { marginTop: 10 },
});
