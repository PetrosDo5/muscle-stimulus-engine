import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Card } from "@/components/card";
import { UpgradePrompt } from "@/components/access-gates";
import { OptionChip } from "@/components/option-chip";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { AppText } from "@/components/typography";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { colors } from "@/constants/colors";
import { stimulusModel } from "@/domain/model/registry";
import type { WorkoutSession } from "@/domain/model/types";
import { calculateSessionStimulus } from "@/domain/stimulus/calculate";
import { localDateKey, startOfMonth } from "@/lib/date-time";
import { canUseFeature } from "@/features/access/access-control";
import { useAppStore } from "@/state/app-store";

type HistoryView = "calendar" | "all";

function formatWorkoutDate(workout: WorkoutSession): string {
  return new Date(workout.startedAt).toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatWorkoutTime(workout: WorkoutSession): string {
  return new Date(workout.startedAt).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function WorkoutHistoryCard({ workout }: { workout: WorkoutSession }) {
  const startEditingWorkout = useAppStore((state) => state.startEditingWorkout);
  const workingSets = calculateSessionStimulus(
    workout,
    stimulusModel,
  ).totalWorkingSets;

  const openWorkout = () => {
    if (!startEditingWorkout(workout.id)) return;
    router.push({ pathname: "/history/[id]", params: { id: workout.id } });
  };

  return (
    <Card onPress={openWorkout} style={styles.workoutCard}>
      <View style={styles.cardHeading}>
        <View style={styles.cardCopy}>
          <AppText variant="heading">{formatWorkoutDate(workout)}</AppText>
          <AppText variant="caption">
            {formatWorkoutTime(workout)} · model {workout.modelVersion}
          </AppText>
        </View>
        <AppText variant="label" color={colors.accent}>
          View & edit →
        </AppText>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <AppText variant="title">{workout.exercises.length}</AppText>
          <AppText variant="caption">exercises</AppText>
        </View>
        <View style={styles.stat}>
          <AppText variant="title" color={colors.accent}>
            {workingSets}
          </AppText>
          <AppText variant="caption">working sets</AppText>
        </View>
      </View>
    </Card>
  );
}

export default function WorkoutHistoryScreen() {
  const history = useAppStore((state) => state.history);
  const access = useAppStore((state) => state.access);
  const fullHistory = canUseFeature(access, "full_history");
  const today = useMemo(() => new Date(), []);
  const [view, setView] = useState<HistoryView>("calendar");
  const [selectedDate, setSelectedDate] = useState(today);
  const [visibleMonth, setVisibleMonth] = useState(startOfMonth(today));
  const workoutCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const workout of history) {
      const key = localDateKey(workout.startedAt);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }, [history]);
  const selectedWorkouts = useMemo(
    () =>
      history.filter(
        (workout) =>
          localDateKey(workout.startedAt) === localDateKey(selectedDate),
      ),
    [history, selectedDate],
  );
  const displayedWorkouts =
    fullHistory && view === "calendar" ? selectedWorkouts : history;
  const listTitle = !fullHistory
    ? "This week’s workouts"
    : view === "calendar"
      ? selectedDate.toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        })
      : "All completed workouts";

  return (
    <Screen testID="workout-history-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Back
        </AppText>
      </Pressable>

      <PageHeader
        badge={fullHistory ? `${history.length} saved` : "Free plan"}
        description={
          fullHistory
            ? "Today is selected when the calendar opens. Highlighted days contain saved workouts—choose one to review or edit it."
            : "Free includes the current week. Older workouts remain safely stored and become visible again with Premium."
        }
        eyebrow={fullHistory ? "Workout calendar" : "Current week history"}
        title={
          fullHistory
            ? "Your training, day by day."
            : "This week stays visible."
        }
      />

      {fullHistory ? (
        <View style={styles.viewOptions}>
          <OptionChip
            label="Calendar"
            onPress={() => setView("calendar")}
            selected={view === "calendar"}
          />
          <OptionChip
            label="All workouts"
            onPress={() => setView("all")}
            selected={view === "all"}
          />
        </View>
      ) : null}

      {fullHistory && view === "calendar" ? (
        <WorkoutCalendar
          onSelectDate={setSelectedDate}
          onVisibleMonthChange={setVisibleMonth}
          selectedDate={selectedDate}
          visibleMonth={visibleMonth}
          workoutCounts={workoutCounts}
        />
      ) : null}

      <SectionHeader
        eyebrow={
          !fullHistory
            ? "Available now"
            : view === "calendar"
              ? "Selected day"
              : "History"
        }
        title={listTitle}
        detail={`${displayedWorkouts.length} workout${displayedWorkouts.length === 1 ? "" : "s"}`}
      />

      {displayedWorkouts.length === 0 ? (
        <Card style={styles.emptyCard}>
          <AppText variant="heading">
            {history.length === 0
              ? "No completed workouts yet"
              : "No workouts on this day"}
          </AppText>
          <AppText color={colors.mutedStrong}>
            {history.length === 0
              ? "Finish your first workout and it will appear on its selected calendar date."
              : "Choose another highlighted day or switch to All workouts."}
          </AppText>
        </Card>
      ) : (
        <View style={styles.list}>
          {displayedWorkouts.map((workout) => (
            <WorkoutHistoryCard key={workout.id} workout={workout} />
          ))}
        </View>
      )}

      {!fullHistory ? (
        <UpgradePrompt
          title="Unlock your complete workout calendar"
          description="Premium restores every older workout without deleting or moving any of your saved data."
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewOptions: { flexDirection: "row", gap: 8, marginBottom: 12 },
  list: { gap: 10 },
  workoutCard: { gap: 18 },
  cardHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 18,
  },
  cardCopy: { flex: 1, gap: 4 },
  stats: { flexDirection: "row", gap: 10 },
  stat: {
    flex: 1,
    gap: 3,
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.surfaceRaised,
  },
  emptyCard: { alignItems: "flex-start", gap: 8 },
});
