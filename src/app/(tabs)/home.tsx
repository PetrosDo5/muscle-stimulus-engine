import { router } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { StatusPill } from "@/components/status-pill";
import { AppText } from "@/components/typography";
import { colors, statusColors } from "@/constants/colors";
import { getMuscleName } from "@/domain/model/names";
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
  const history = useAppStore((state) => state.history);
  const startEditingWorkout = useAppStore((state) => state.startEditingWorkout);
  const weeklySessions = sessionsInCurrentWeek(history);
  const sessions =
    currentWorkout.exercises.length > 0
      ? [...weeklySessions, currentWorkout]
      : weeklySessions;
  const completion = calculateWeeklyCompletion(
    sessions,
    stimulusModel,
    profile.trainingDays,
  );
  const average =
    completion.reduce(
      (total, muscle) => total + Math.min(muscle.completionRatio, 1),
      0,
    ) / completion.length;
  const undertrained = [...completion]
    .sort((a, b) => a.completionRatio - b.completionRatio)
    .slice(0, 3);
  const lowestCoverageMuscle = undertrained[0];
  const weeklyPercentage = Math.round(average * 100);
  const weeklyStatus =
    weeklySessions.length === 0
      ? { label: "Waiting for your first session", color: colors.mutedStrong }
      : average < 0.8
        ? { label: "Week in progress", color: colors.amber }
        : average <= 1.1
          ? { label: "Strong weekly coverage", color: colors.accent }
          : { label: "High weekly coverage", color: colors.blue };
  const nextStep =
    currentWorkout.exercises.length > 0
      ? {
          title: "Your workout is ready to continue.",
          body: `${currentWorkout.exercises.length} exercises are already in the draft. Finish logging when you are ready.`,
          label: "Continue workout",
        }
      : weeklySessions.length === 0
        ? {
            title: "Start with one focused workout.",
            body: "Choose the date first, add your exercises, and the weekly map will update as you log working sets.",
            label: "Start a workout",
          }
        : {
            title: lowestCoverageMuscle
              ? `${getMuscleName(lowestCoverageMuscle.muscleId)} has the lowest coverage right now.`
              : "Open the muscle map before planning your next workout.",
            body: "Use this as a planning signal, not a command. Open the muscle map to see every contribution before choosing your next workout.",
            label: "Open muscle map",
          };

  useEffect(() => {
    prepareCurrentWorkoutDate();
  }, [prepareCurrentWorkoutDate]);

  return (
    <Screen testID="home-screen">
      <PageHeader
        badge={`Model ${stimulusModel.model_version}`}
        description="A calm overview of this week, what has been logged, and the clearest next step."
        eyebrow="Your dashboard"
        title="Welcome back. Let’s make the week clear."
      />

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View>
            <AppText variant="caption" color={colors.accent}>
              WEEKLY MUSCLE COVERAGE
            </AppText>
            <AppText variant="display">{weeklyPercentage}%</AppText>
          </View>
          <StatusPill color={weeklyStatus.color} label={weeklyStatus.label} />
        </View>
        <ProgressBar progress={average} height={10} />
        <AppText color={colors.mutedStrong}>
          Average progress toward the weekly target across all 22 muscle
          regions, based on your {profile.trainingDays}-day schedule.
        </AppText>
        <View style={styles.heroFooter}>
          <AppText variant="caption">
            {weeklySessions.length} completed{" "}
            {weeklySessions.length === 1 ? "session" : "sessions"}
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            Resets every Monday
          </AppText>
        </View>
      </Card>

      <SectionHeader eyebrow="Next step" title="What to do now" />
      <ExplainerCard
        description={nextStep.body}
        symbol="→"
        title={nextStep.title}
        tone={weeklySessions.length === 0 ? "blue" : "accent"}
      >
        <Button
          label={nextStep.label}
          onPress={() =>
            currentWorkout.exercises.length > 0 || weeklySessions.length === 0
              ? router.push("/(tabs)/workout")
              : router.push("/(tabs)/muscles")
          }
        />
      </ExplainerCard>

      <SectionHeader
        description="The three regions furthest from their weekly range. Tap one to see exactly which exercises contributed."
        eyebrow="Plan with context"
        title="Lowest weekly coverage"
        detail="Tap for details"
      />
      <View style={styles.priorityGrid}>
        {undertrained.map((muscle) => (
          <Card
            key={muscle.muscleId}
            style={styles.priorityCard}
            onPress={() =>
              router.push({
                pathname: "/muscle/[id]",
                params: { id: muscle.muscleId },
              })
            }
          >
            <AppText variant="label">{getMuscleName(muscle.muscleId)}</AppText>
            <AppText variant="title" color={statusColors[muscle.status]}>
              {Math.round(muscle.completionRatio * 100)}%
            </AppText>
            <ProgressBar
              color={statusColors[muscle.status]}
              height={6}
              progress={muscle.displayRatio / 1.5}
            />
            <AppText variant="caption">
              {Math.max(0, Math.round(muscle.targetEct - muscle.ect))} stimulus
              points to target
            </AppText>
          </Card>
        ))}
      </View>

      <SectionHeader
        eyebrow="Workout"
        description="Your draft is saved automatically to this account."
        title="Workout workspace"
      />
      <Card style={styles.workoutCard}>
        <View style={styles.workoutCopy}>
          <AppText variant="heading">
            {currentWorkout.exercises.length > 0
              ? `${currentWorkout.exercises.length} exercises added`
              : "Nothing drafted yet"}
          </AppText>
          <AppText variant="caption">
            {new Date(currentWorkout.startedAt).toLocaleDateString(undefined, {
              weekday: "short",
              month: "short",
              day: "numeric",
            })}{" "}
            ·{" "}
            {new Date(currentWorkout.startedAt).toLocaleTimeString(undefined, {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </AppText>
        </View>
        <Button
          label={
            currentWorkout.exercises.length > 0
              ? "Continue workout"
              : "Choose date & start"
          }
          onPress={() => router.push("/(tabs)/workout")}
        />
      </Card>

      <SectionHeader
        description="Open any saved workout to review or edit it."
        title="Recent activity"
      />
      {history.length === 0 ? (
        <Card style={styles.emptyCard}>
          <AppText variant="heading">No completed sessions yet</AppText>
          <AppText color={colors.muted}>
            Finish your first workout and it will appear here, in your calendar,
            and in Progress.
          </AppText>
        </Card>
      ) : (
        history.slice(0, 3).map((workout) => (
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
            <View>
              <AppText variant="label">
                {new Date(workout.startedAt).toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </AppText>
              <AppText variant="caption">
                {workout.exercises.length} exercises · saved workout
              </AppText>
            </View>
            <AppText variant="label" color={colors.accent}>
              View & edit →
            </AppText>
          </Card>
        ))
      )}
      <Button
        label="Open workout calendar"
        onPress={() => router.push("/history")}
        style={styles.historyButton}
        variant="secondary"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    gap: 16,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  heroTop: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  heroFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  priorityGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  priorityCard: { minWidth: 210, flex: 1, gap: 9, padding: 17 },
  workoutCard: { gap: 18 },
  workoutCopy: { gap: 5 },
  emptyCard: { alignItems: "flex-start", gap: 8 },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  historyButton: { marginTop: 4 },
});
