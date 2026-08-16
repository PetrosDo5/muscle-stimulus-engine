import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { colors } from "@/constants/colors";
import { isDateVisibleForAccess } from "@/features/access/access-control";
import { startOfMonth, withLocalDate } from "@/lib/date-time";
import { useAppStore, type WorkoutEditorTarget } from "@/state/app-store";

export default function WorkoutDateTimeScreen() {
  const params = useLocalSearchParams<{
    target?: string | string[];
    exerciseId?: string | string[];
    programId?: string | string[];
    dayId?: string | string[];
  }>();
  const rawTarget = Array.isArray(params.target)
    ? params.target[0]
    : params.target;
  const pendingExerciseId = Array.isArray(params.exerciseId)
    ? params.exerciseId[0]
    : params.exerciseId;
  const programId = Array.isArray(params.programId)
    ? params.programId[0]
    : params.programId;
  const dayId = Array.isArray(params.dayId) ? params.dayId[0] : params.dayId;
  const startingProgram = Boolean(programId && dayId);
  const target: WorkoutEditorTarget =
    rawTarget === "editing" ? "editing" : "current";
  const currentWorkout = useAppStore((state) => state.currentWorkout);
  const currentWorkoutDateCustomized = useAppStore(
    (state) => state.currentWorkoutDateCustomized,
  );
  const editingWorkout = useAppStore((state) => state.editingWorkout);
  const setWorkoutStartedAt = useAppStore((state) => state.setWorkoutStartedAt);
  const addExercise = useAppStore((state) => state.addExercise);
  const access = useAppStore((state) => state.access);
  const workout = target === "editing" ? editingWorkout : currentWorkout;
  const firstStep =
    target === "current" &&
    currentWorkout.exercises.length === 0 &&
    !currentWorkoutDateCustomized;
  const initialDate = useMemo(
    () => new Date(workout?.startedAt ?? currentWorkout.startedAt),
    [currentWorkout.startedAt, workout?.startedAt],
  );
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [visibleMonth, setVisibleMonth] = useState(startOfMonth(initialDate));
  const validDate = isDateVisibleForAccess(access, selectedDate);

  if (!workout) {
    return (
      <Screen>
        <Pressable hitSlop={12} onPress={() => router.back()}>
          <AppText variant="label" color={colors.muted}>
            ← Back
          </AppText>
        </Pressable>
        <Card style={styles.unavailableCard}>
          <AppText variant="heading">Workout unavailable</AppText>
          <AppText color={colors.muted}>
            Return to your workout history and open the workout again.
          </AppText>
        </Card>
      </Screen>
    );
  }

  const selectDate = (day: Date) => {
    setSelectedDate((current) => withLocalDate(current, day));
  };

  const useToday = () => {
    const now = new Date();
    setSelectedDate(now);
    setVisibleMonth(startOfMonth(now));
  };

  const confirm = () => {
    if (!validDate) return;
    if (target === "current" && programId && dayId) {
      router.replace({
        pathname: "/program-start",
        params: {
          programId,
          dayId,
          startedAt: selectedDate.toISOString(),
        },
      });
      return;
    }
    setWorkoutStartedAt(selectedDate.toISOString(), target);
    if (target === "current" && pendingExerciseId) {
      addExercise(pendingExerciseId, "current");
      router.replace("/(tabs)/workout");
      return;
    }
    router.back();
  };

  return (
    <Screen testID="workout-date-time-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Cancel
        </AppText>
      </Pressable>

      <PageHeader
        {...(startingProgram || firstStep ? { badge: "Step 1 of 2" } : {})}
        description={
          startingProgram
            ? "Choose the day first. You will review the exercises next."
            : firstStep
              ? "Today is already selected. Change it only if you are logging another day."
              : target === "editing"
                ? "Choose the correct day for this saved workout."
                : "Choose the day you want this workout saved under."
        }
        eyebrow="Workout date"
        title="Choose the day"
      />

      <WorkoutCalendar
        onSelectDate={selectDate}
        onVisibleMonthChange={setVisibleMonth}
        selectedDate={selectedDate}
        visibleMonth={visibleMonth}
      />

      <Card style={styles.selectedCard}>
        <View style={styles.selectedCopy}>
          <AppText variant="caption" color={colors.accent}>
            SELECTED DAY
          </AppText>
          <AppText variant="heading">
            {selectedDate.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </AppText>
        </View>
        <Pressable hitSlop={8} onPress={useToday}>
          <AppText variant="label" color={colors.accent}>
            Today
          </AppText>
        </Pressable>
      </Card>

      {!validDate ? (
        <Card style={styles.dateLimit}>
          <AppText variant="caption" color={colors.amber}>
            Free workouts can be logged only inside the current week. Older
            dates remain available with Premium.
          </AppText>
          <Pressable onPress={() => router.push("/subscription")}>
            <AppText variant="label" color={colors.accent}>
              View Premium →
            </AppText>
          </Pressable>
        </Card>
      ) : null}

      <Button
        disabled={!validDate}
        label={startingProgram ? "Continue to preview" : "Use this date"}
        onPress={confirm}
        style={styles.confirmButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  selectedCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginTop: 12,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  selectedCopy: { flex: 1, gap: 3 },
  confirmButton: { marginTop: 12 },
  dateLimit: {
    gap: 8,
    marginTop: 12,
    backgroundColor: colors.amberSoft,
    borderColor: "#5A4022",
  },
  unavailableCard: { gap: 8, marginTop: 28 },
});
