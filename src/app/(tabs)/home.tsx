import { router } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { stimulusModel } from "@/domain/model/registry";
import {
  calculateWeeklyCompletion,
  sessionsInCurrentWeek,
} from "@/domain/stimulus/calculate";
import { useAppStore } from "@/state/app-store";

export default function HomeScreen() {
  const profile = useAppStore((state) => state.profile);
  const currentWorkout = useAppStore((state) => state.currentWorkout);
  const prepareCurrentWorkoutDate = useAppStore(
    (state) => state.prepareCurrentWorkoutDate,
  );
  const setWorkoutStartedAt = useAppStore((state) => state.setWorkoutStartedAt);
  const history = useAppStore((state) => state.history);
  const startEditingWorkout = useAppStore((state) => state.startEditingWorkout);
  const weeklySessions = sessionsInCurrentWeek(history);
  const hasDraft = currentWorkout.exercises.length > 0;
  const completion = calculateWeeklyCompletion(
    weeklySessions,
    stimulusModel,
    profile.trainingDays,
  );
  const average =
    completion.reduce(
      (total, muscle) => total + Math.min(muscle.completionRatio, 1),
      0,
    ) / completion.length;
  const weeklyPercentage = Math.round(average * 100);

  useEffect(() => {
    prepareCurrentWorkoutDate();
  }, [prepareCurrentWorkoutDate]);

  const startToday = () => {
    setWorkoutStartedAt(new Date().toISOString(), "current");
    router.push("/(tabs)/workout");
  };

  return (
    <Screen testID="home-screen">
      <PageHeader
        description={
          hasDraft
            ? "Your unfinished workout is waiting for you."
            : "Start now, choose another date, or use one of your programs."
        }
        eyebrow="Home"
        title={hasDraft ? "Ready to continue?" : "Ready to train?"}
      />

      <Card style={styles.startCard}>
        <View style={styles.startIcon}>
          <AppText variant="heading" color={colors.accentInk}>
            +
          </AppText>
        </View>
        <View style={styles.startCopy}>
          <AppText variant="title">
            {hasDraft ? "Continue workout" : "Start today's workout"}
          </AppText>
          <AppText color={colors.mutedStrong}>
            {hasDraft
              ? `${currentWorkout.exercises.length} exercise${currentWorkout.exercises.length === 1 ? "" : "s"} already added.`
              : "Add exercises, log your sets, and save when you are done."}
          </AppText>
        </View>
        <Button
          label={hasDraft ? "Continue" : "Start workout"}
          onPress={hasDraft ? () => router.push("/(tabs)/workout") : startToday}
          testID="quick-start-workout"
        />
        {!hasDraft ? (
          <View style={styles.startOptions}>
            <Button
              label="Choose another date"
              onPress={() =>
                router.push({
                  pathname: "/workout-date-time",
                  params: { target: "current" },
                })
              }
              style={styles.optionButton}
              variant="secondary"
            />
            <Button
              label="Use a program"
              onPress={() => router.push("/programs")}
              style={styles.optionButton}
              variant="ghost"
            />
          </View>
        ) : null}
      </Card>

      <SectionHeader title="This week" />
      <Card style={styles.weekCard}>
        <View style={styles.weekTop}>
          <View style={styles.weekCopy}>
            <AppText variant="heading">
              {weeklySessions.length} workout
              {weeklySessions.length === 1 ? "" : "s"} completed
            </AppText>
            <AppText variant="caption">
              {weeklyPercentage}% of your weekly muscle targets
            </AppText>
          </View>
          <AppText variant="title" color={colors.accent}>
            {weeklyPercentage}%
          </AppText>
        </View>
        <ProgressBar progress={average} height={8} />
        <Button
          label="See muscle details"
          onPress={() => router.push("/(tabs)/muscles")}
          variant="ghost"
        />
      </Card>

      <SectionHeader
        {...(history.length > 0 ? { detail: `${history.length} saved` } : {})}
        title="Recent workouts"
      />
      {history.length === 0 ? (
        <Card style={styles.emptyCard}>
          <AppText variant="heading">No saved workouts yet</AppText>
          <AppText color={colors.mutedStrong}>
            Your finished workouts will appear here.
          </AppText>
        </Card>
      ) : (
        history.slice(0, 2).map((workout) => (
          <Card
            key={workout.id}
            onPress={() => {
              if (!startEditingWorkout(workout.id)) return;
              router.push({
                pathname: "/history/[id]",
                params: { id: workout.id },
              });
            }}
            style={styles.activityRow}
          >
            <View style={styles.activityCopy}>
              <AppText variant="label">
                {new Date(workout.startedAt).toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </AppText>
              <AppText variant="caption">
                {workout.exercises.length} exercise
                {workout.exercises.length === 1 ? "" : "s"}
              </AppText>
            </View>
            <AppText variant="label" color={colors.accent}>
              Edit →
            </AppText>
          </Card>
        ))
      )}
      <Button
        label="View workout history"
        onPress={() => router.push("/(tabs)/workouts")}
        style={styles.historyButton}
        variant="secondary"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  startCard: {
    gap: 18,
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  startIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  startCopy: { gap: 6 },
  startOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  optionButton: { flex: 1, minWidth: 170 },
  weekCard: { gap: 14 },
  weekTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  weekCopy: { flex: 1, gap: 3 },
  emptyCard: { alignItems: "flex-start", gap: 8 },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginBottom: 8,
  },
  activityCopy: { flex: 1, gap: 3 },
  historyButton: { marginTop: 4 },
});
