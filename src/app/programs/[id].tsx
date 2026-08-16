import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { exercisesById } from "@/domain/model/registry";
import {
  deleteProgram,
  loadProgram,
  removeProgramExercise,
  updateProgram,
  updateProgramDay,
  updateProgramExercise,
  type WorkoutProgram,
} from "@/services/supabase/programs";

export default function ProgramDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [program, setProgram] = useState<WorkoutProgram | null>(null);
  const [programName, setProgramName] = useState("");
  const [dayNames, setDayNames] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [deleteArmed, setDeleteArmed] = useState(false);

  const refresh = useCallback(async () => {
    if (!id) return;
    setError("");
    try {
      const nextProgram = await loadProgram(id);
      setProgram(nextProgram);
      setProgramName(nextProgram.name);
      setDayNames(
        Object.fromEntries(nextProgram.days.map((day) => [day.id, day.name])),
      );
      setNotes(
        Object.fromEntries(
          nextProgram.days.flatMap((day) =>
            day.exercises.map((exercise) => [exercise.id, exercise.notes]),
          ),
        ),
      );
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "The training program could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  async function mutate(key: string, action: () => Promise<void>) {
    setBusyId(key);
    setError("");
    try {
      await action();
      await refresh();
    } catch (mutationError: unknown) {
      setError(
        mutationError instanceof Error
          ? mutationError.message
          : "The program change could not be saved.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function removeProgram() {
    if (!program || !deleteArmed) {
      setDeleteArmed(true);
      return;
    }
    setBusyId("delete");
    setError("");
    try {
      await deleteProgram(program.id);
      router.replace("/programs");
    } catch (deleteError: unknown) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "The program could not be deleted.",
      );
      setBusyId("");
      setDeleteArmed(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled" testID="program-details-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Programs
        </AppText>
      </Pressable>

      {loading ? (
        <Card style={styles.statusCard}>
          <AppText variant="heading">Loading program…</AppText>
        </Card>
      ) : !program ? (
        <Card style={styles.statusCard}>
          <AppText variant="heading">Program unavailable</AppText>
          <AppText color={colors.muted}>
            {error || "It may have been deleted."}
          </AppText>
          <Button
            label="Back to programs"
            onPress={() => router.replace("/programs")}
          />
        </Card>
      ) : (
        <>
          <View style={styles.heading}>
            <AppText variant="caption" color={colors.accent}>
              {program.daysPerWeek}-DAY TRAINING PROGRAM
            </AppText>
            <AppText variant="title">Build each day deliberately.</AppText>
          </View>

          {error ? (
            <Card style={styles.errorCard}>
              <AppText variant="label" color={colors.red}>
                CHANGE NOT SAVED
              </AppText>
              <AppText>{error}</AppText>
            </Card>
          ) : null}

          <Card style={styles.settingsCard}>
            <View style={styles.field}>
              <AppText variant="caption">PROGRAM NAME</AppText>
              <TextInput
                maxLength={120}
                onChangeText={setProgramName}
                placeholderTextColor={colors.muted}
                style={styles.input}
                value={programName}
              />
            </View>
            <Button
              disabled={
                busyId === "program" ||
                programName.trim().length === 0 ||
                programName.trim() === program.name
              }
              label={busyId === "program" ? "Saving…" : "Save program name"}
              onPress={() =>
                void mutate("program", () =>
                  updateProgram(program.id, { name: programName }),
                )
              }
              variant="secondary"
            />
            <View style={styles.activeRow}>
              <View style={styles.copy}>
                <AppText variant="label">
                  {program.isActive ? "Program active" : "Program paused"}
                </AppText>
                <AppText variant="caption" color={colors.muted}>
                  Pausing keeps every day and exercise saved.
                </AppText>
              </View>
              <Button
                disabled={busyId === "active"}
                label={program.isActive ? "Pause" : "Activate"}
                onPress={() =>
                  void mutate("active", () =>
                    updateProgram(program.id, { isActive: !program.isActive }),
                  )
                }
                variant={program.isActive ? "secondary" : "primary"}
              />
            </View>
          </Card>

          <View style={styles.days}>
            {program.days.map((day) => (
              <Card key={day.id} style={styles.dayCard}>
                <View style={styles.dayHeader}>
                  <View style={styles.dayIndex}>
                    <AppText variant="label" color={colors.accentInk}>
                      {day.dayIndex}
                    </AppText>
                  </View>
                  <View style={[styles.field, styles.copy]}>
                    <AppText variant="caption">DAY NAME</AppText>
                    <TextInput
                      maxLength={120}
                      onChangeText={(value) =>
                        setDayNames((current) => ({
                          ...current,
                          [day.id]: value,
                        }))
                      }
                      placeholder={`Day ${day.dayIndex}`}
                      placeholderTextColor={colors.muted}
                      style={styles.dayNameInput}
                      value={dayNames[day.id] ?? day.name}
                    />
                  </View>
                  <Button
                    disabled={
                      busyId === day.id ||
                      !(dayNames[day.id] ?? day.name).trim() ||
                      (dayNames[day.id] ?? day.name).trim() === day.name
                    }
                    label="Save"
                    onPress={() =>
                      void mutate(day.id, () =>
                        updateProgramDay(day.id, dayNames[day.id] ?? day.name),
                      )
                    }
                    variant="secondary"
                  />
                </View>

                {day.exercises.length === 0 ? (
                  <View style={styles.emptyDay}>
                    <AppText variant="label">No exercises yet</AppText>
                    <AppText variant="caption" color={colors.muted}>
                      Add movements in the order you plan to perform them.
                    </AppText>
                  </View>
                ) : (
                  <View style={styles.exerciseList}>
                    {day.exercises.map((plannedExercise, index) => {
                      const exercise = exercisesById.get(
                        plannedExercise.exerciseId,
                      );
                      return (
                        <View
                          key={plannedExercise.id}
                          style={styles.exerciseRow}
                        >
                          <View style={styles.exerciseTop}>
                            <View style={styles.orderPill}>
                              <AppText variant="caption">{index + 1}</AppText>
                            </View>
                            <View style={styles.copy}>
                              <AppText variant="label">
                                {exercise?.name ?? plannedExercise.exerciseId}
                              </AppText>
                              <AppText variant="caption" color={colors.muted}>
                                {exercise
                                  ? `${exercise.category} · ${exercise.subcategory}`
                                  : `Model ${plannedExercise.modelVersion}`}
                              </AppText>
                            </View>
                            <View style={styles.setsControl}>
                              <Pressable
                                accessibilityLabel="Remove one prescribed set"
                                disabled={busyId === plannedExercise.id}
                                onPress={() =>
                                  void mutate(plannedExercise.id, () =>
                                    updateProgramExercise(plannedExercise.id, {
                                      prescribedSets:
                                        plannedExercise.prescribedSets - 1,
                                    }),
                                  )
                                }
                                style={styles.setButton}
                              >
                                <AppText variant="heading">−</AppText>
                              </Pressable>
                              <View style={styles.setCount}>
                                <AppText variant="heading">
                                  {plannedExercise.prescribedSets}
                                </AppText>
                                <AppText variant="caption">SETS</AppText>
                              </View>
                              <Pressable
                                accessibilityLabel="Add one prescribed set"
                                disabled={busyId === plannedExercise.id}
                                onPress={() =>
                                  void mutate(plannedExercise.id, () =>
                                    updateProgramExercise(plannedExercise.id, {
                                      prescribedSets:
                                        plannedExercise.prescribedSets + 1,
                                    }),
                                  )
                                }
                                style={styles.setButton}
                              >
                                <AppText variant="heading">+</AppText>
                              </Pressable>
                            </View>
                          </View>
                          <TextInput
                            maxLength={2000}
                            multiline
                            onChangeText={(value) =>
                              setNotes((current) => ({
                                ...current,
                                [plannedExercise.id]: value,
                              }))
                            }
                            placeholder="Optional setup, tempo, or progression notes"
                            placeholderTextColor={colors.muted}
                            style={styles.notesInput}
                            value={
                              notes[plannedExercise.id] ?? plannedExercise.notes
                            }
                          />
                          <View style={styles.exerciseActions}>
                            <Button
                              disabled={
                                busyId === plannedExercise.id ||
                                (notes[plannedExercise.id] ??
                                  plannedExercise.notes) ===
                                  plannedExercise.notes
                              }
                              label="Save notes"
                              onPress={() =>
                                void mutate(plannedExercise.id, () =>
                                  updateProgramExercise(plannedExercise.id, {
                                    notes:
                                      notes[plannedExercise.id] ??
                                      plannedExercise.notes,
                                  }),
                                )
                              }
                              variant="secondary"
                              style={styles.actionButton}
                            />
                            <Button
                              disabled={busyId === plannedExercise.id}
                              label="Remove"
                              onPress={() =>
                                void mutate(plannedExercise.id, () =>
                                  removeProgramExercise(plannedExercise.id),
                                )
                              }
                              variant="danger"
                              style={styles.actionButton}
                            />
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                {day.exercises.length > 0 ? (
                  <View style={styles.startBlock}>
                    <AppText variant="caption" color={colors.muted}>
                      Choose date → preview exercises → start workout
                    </AppText>
                    <Button
                      label={`Preview & start ${day.name}`}
                      onPress={() =>
                        router.push({
                          pathname: "/workout-date-time",
                          params: {
                            target: "current",
                            programId: program.id,
                            dayId: day.id,
                          },
                        })
                      }
                    />
                  </View>
                ) : null}

                <Button
                  label="Add exercise"
                  onPress={() =>
                    router.push({
                      pathname: "/program-exercise-picker",
                      params: { dayId: day.id, programId: program.id },
                    })
                  }
                  variant={day.exercises.length > 0 ? "secondary" : "primary"}
                />
              </Card>
            ))}
          </View>

          <Card style={styles.deleteCard}>
            <AppText variant="heading">Delete program</AppText>
            <AppText color={colors.muted}>
              Completed workouts stay untouched. The planned days and their
              prescribed exercises will be permanently removed.
            </AppText>
            {deleteArmed ? (
              <AppText variant="caption" color={colors.red}>
                Press delete once more to confirm.
              </AppText>
            ) : null}
            <View style={styles.exerciseActions}>
              <Button
                disabled={busyId === "delete"}
                label={
                  busyId === "delete"
                    ? "Deleting…"
                    : deleteArmed
                      ? "Confirm delete"
                      : "Delete program"
                }
                onPress={() => void removeProgram()}
                variant="danger"
                style={styles.actionButton}
              />
              {deleteArmed ? (
                <Button
                  label="Cancel"
                  onPress={() => setDeleteArmed(false)}
                  variant="secondary"
                  style={styles.actionButton}
                />
              ) : null}
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7, marginTop: 28, marginBottom: 20 },
  statusCard: { gap: 10, marginTop: 28 },
  settingsCard: { gap: 15 },
  field: { gap: 6 },
  input: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  activeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  copy: { flex: 1, gap: 3 },
  days: { gap: 14, marginTop: 18 },
  dayCard: { gap: 14 },
  dayHeader: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  dayIndex: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    marginBottom: 5,
  },
  dayNameInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  emptyDay: {
    gap: 4,
    padding: 14,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  exerciseList: { gap: 10 },
  exerciseRow: {
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  exerciseTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  orderPill: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  setsControl: { flexDirection: "row", alignItems: "center" },
  setButton: {
    width: 36,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: colors.surfaceRaised,
  },
  setCount: { minWidth: 48, alignItems: "center" },
  notesInput: {
    minHeight: 64,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    textAlignVertical: "top",
  },
  exerciseActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  startBlock: { gap: 8, marginTop: 2 },
  actionButton: { flex: 1, minWidth: 120 },
  deleteCard: {
    gap: 12,
    marginTop: 22,
    backgroundColor: "#241516",
    borderColor: "#4E292B",
  },
  errorCard: {
    gap: 8,
    marginBottom: 14,
    backgroundColor: "#35191A",
    borderColor: "#663031",
  },
});
