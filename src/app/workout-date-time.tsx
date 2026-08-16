import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { WorkoutCalendar } from "@/components/workout-calendar";
import { colors } from "@/constants/colors";
import { isDateVisibleForAccess } from "@/features/access/access-control";
import {
  formatClockPart,
  parseClockPart,
  startOfMonth,
  withLocalDate,
  withLocalTime,
} from "@/lib/date-time";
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
  const [hourText, setHourText] = useState(
    formatClockPart(initialDate.getHours()),
  );
  const [minuteText, setMinuteText] = useState(
    formatClockPart(initialDate.getMinutes()),
  );
  const hour = parseClockPart(hourText, 23);
  const minute = parseClockPart(minuteText, 59);
  const validTime = hour !== null && minute !== null;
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

  const useNow = () => {
    const now = new Date();
    setSelectedDate(now);
    setVisibleMonth(startOfMonth(now));
    setHourText(formatClockPart(now.getHours()));
    setMinuteText(formatClockPart(now.getMinutes()));
  };

  const confirm = () => {
    if (hour === null || minute === null || !validDate) return;
    const dateTime = withLocalTime(selectedDate, hour, minute);
    if (target === "current" && programId && dayId) {
      router.replace({
        pathname: "/program-start",
        params: {
          programId,
          dayId,
          startedAt: dateTime.toISOString(),
        },
      });
      return;
    }
    setWorkoutStartedAt(dateTime.toISOString(), target);
    if (target === "current" && pendingExerciseId) {
      addExercise(pendingExerciseId, "current");
      router.replace("/(tabs)/workout");
      return;
    }
    router.back();
  };

  return (
    <Screen
      keyboardShouldPersistTaps="handled"
      testID="workout-date-time-screen"
    >
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Cancel
        </AppText>
      </Pressable>

      <PageHeader
        badge={startingProgram || firstStep ? "Step 1 of 2" : "Editable"}
        description={
          startingProgram
            ? "Choose the date and time first. Next, you will preview the exact exercises before anything is added to your workout."
            : firstStep
              ? "Today and the current time are selected for you. Change either one before continuing if this workout happened earlier."
              : "Choose the real date and start time so your calendar, weekly map, and progress comparisons stay accurate."
        }
        eyebrow="Workout date & time"
        title="When did this workout happen?"
      />

      <WorkoutCalendar
        onSelectDate={selectDate}
        onVisibleMonthChange={setVisibleMonth}
        selectedDate={selectedDate}
        visibleMonth={visibleMonth}
      />

      <Card style={styles.timeCard}>
        <View style={styles.timeHeading}>
          <View style={styles.timeCopy}>
            <AppText variant="caption" color={colors.accent}>
              SELECTED DATE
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
          <Pressable hitSlop={8} onPress={useNow}>
            <AppText variant="label" color={colors.accent}>
              Use now
            </AppText>
          </Pressable>
        </View>

        <View style={styles.clockRow}>
          <View style={styles.clockField}>
            <AppText variant="caption">HOUR</AppText>
            <TextInput
              accessibilityLabel="Workout hour"
              keyboardType="number-pad"
              maxLength={2}
              onChangeText={(value) =>
                setHourText(value.replace(/\D/g, "").slice(0, 2))
              }
              placeholder="00"
              placeholderTextColor={colors.muted}
              selectTextOnFocus
              style={styles.clockInput}
              value={hourText}
            />
          </View>
          <AppText variant="title" style={styles.colon}>
            :
          </AppText>
          <View style={styles.clockField}>
            <AppText variant="caption">MINUTE</AppText>
            <TextInput
              accessibilityLabel="Workout minute"
              keyboardType="number-pad"
              maxLength={2}
              onChangeText={(value) =>
                setMinuteText(value.replace(/\D/g, "").slice(0, 2))
              }
              placeholder="00"
              placeholderTextColor={colors.muted}
              selectTextOnFocus
              style={styles.clockInput}
              value={minuteText}
            />
          </View>
        </View>

        {!validTime ? (
          <AppText variant="caption" color={colors.red}>
            Enter an hour from 00–23 and minutes from 00–59.
          </AppText>
        ) : null}
        {!validDate ? (
          <View style={styles.dateLimit}>
            <AppText variant="caption" color={colors.amber}>
              Free workouts can be logged only inside the current week. Older
              dates remain available with Premium.
            </AppText>
            <Pressable onPress={() => router.push("/subscription")}>
              <AppText variant="label" color={colors.accent}>
                View Premium →
              </AppText>
            </Pressable>
          </View>
        ) : null}
      </Card>

      <Button
        disabled={!validTime || !validDate}
        label={
          startingProgram
            ? "Confirm date & preview workout"
            : firstStep
              ? "Confirm date & continue"
              : "Set workout date & time"
        }
        onPress={confirm}
        style={styles.confirmButton}
      />
      <Button label="Cancel" onPress={() => router.back()} variant="ghost" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  timeCard: {
    gap: 18,
    marginTop: 12,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  timeHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
  },
  timeCopy: { flex: 1, gap: 3 },
  clockRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  clockField: { flex: 1, gap: 6 },
  clockInput: {
    height: 62,
    borderRadius: 16,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    color: colors.ink,
    textAlign: "center",
    fontSize: 26,
    fontWeight: "800",
  },
  colon: { paddingBottom: 14 },
  confirmButton: { marginTop: 12 },
  dateLimit: { gap: 8 },
  unavailableCard: { gap: 8, marginTop: 28 },
});
