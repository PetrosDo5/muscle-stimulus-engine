import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { AppText } from "@/components/typography";
import { WorkoutExerciseEditor } from "@/components/workout-exercise-editor";
import { colors } from "@/constants/colors";
import { stimulusModel } from "@/domain/model/registry";
import { calculateSessionStimulus } from "@/domain/stimulus/calculate";
import { useAppStore } from "@/state/app-store";

export default function EditWorkoutScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const workoutId = Array.isArray(params.id) ? params.id[0] : params.id;
  const history = useAppStore((state) => state.history);
  const editingWorkout = useAppStore((state) => state.editingWorkout);
  const startEditingWorkout = useAppStore((state) => state.startEditingWorkout);
  const cancelEditingWorkout = useAppStore(
    (state) => state.cancelEditingWorkout,
  );
  const saveEditingWorkout = useAppStore((state) => state.saveEditingWorkout);
  const deleteWorkout = useAppStore((state) => state.deleteWorkout);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const sourceWorkout = history.find((workout) => workout.id === workoutId);

  useEffect(() => {
    if (workoutId && sourceWorkout && editingWorkout?.id !== sourceWorkout.id) {
      startEditingWorkout(workoutId);
    }
  }, [editingWorkout?.id, sourceWorkout, startEditingWorkout, workoutId]);

  const workout =
    editingWorkout?.id === workoutId ? editingWorkout : sourceWorkout;
  const stimulus = useMemo(
    () => (workout ? calculateSessionStimulus(workout, stimulusModel) : null),
    [workout],
  );

  if (!workout) {
    return (
      <Screen testID="edit-workout-not-found">
        <Pressable hitSlop={12} onPress={() => router.back()}>
          <AppText variant="label" color={colors.muted}>
            ← Back
          </AppText>
        </Pressable>
        <Card style={styles.notFoundCard}>
          <AppText variant="heading">Workout not found</AppText>
          <AppText color={colors.muted}>
            This workout is no longer available in your history.
          </AppText>
        </Card>
      </Screen>
    );
  }

  const closeWithoutSaving = () => {
    cancelEditingWorkout();
    router.dismissTo("/(tabs)/workouts");
  };

  const saveChanges = () => {
    const saved = saveEditingWorkout();
    if (!saved) return;
    Alert.alert(
      "Workout updated",
      "Your changes were saved to the same workout.",
    );
    router.dismissTo("/(tabs)/workouts");
  };

  const deleteSavedWorkout = () => {
    if (!deleteWorkout(workout.id)) return;
    router.dismissTo("/(tabs)/workouts");
  };

  return (
    <Screen keyboardShouldPersistTaps="handled" testID="edit-workout-screen">
      <Pressable hitSlop={12} onPress={closeWithoutSaving}>
        <AppText variant="label" color={colors.muted}>
          ← Cancel
        </AppText>
      </Pressable>

      <View style={styles.heading}>
        <AppText variant="caption" color={colors.amber}>
          EDITING SAVED WORKOUT
        </AppText>
        <AppText variant="title">
          {new Date(workout.startedAt).toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </AppText>
        <AppText color={colors.muted}>Update exercises, sets, or date.</AppText>
      </View>

      <View style={styles.metrics}>
        <Card style={styles.metric}>
          <AppText variant="display">{workout.exercises.length}</AppText>
          <AppText variant="caption">exercises</AppText>
        </Card>
        <Card style={styles.metric}>
          <AppText variant="display" color={colors.accent}>
            {stimulus?.totalWorkingSets ?? 0}
          </AppText>
          <AppText variant="caption">working sets</AppText>
        </Card>
      </View>

      <Card
        onPress={() =>
          router.push({
            pathname: "/workout-date-time",
            params: { target: "editing" },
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
              year: "numeric",
            })}
          </AppText>
        </View>
        <AppText variant="label" color={colors.accent}>
          Change →
        </AppText>
      </Card>

      <Card style={styles.draftNotice}>
        <AppText variant="label" color={colors.amber}>
          DRAFT MODE
        </AppText>
        <AppText variant="caption">
          Your original workout stays unchanged until you press Save changes.
        </AppText>
      </Card>

      <SectionHeader
        title="Exercises"
        detail={`${workout.exercises.length} added`}
      />
      <View style={styles.exerciseList}>
        {workout.exercises.map((exercise) => (
          <WorkoutExerciseEditor
            exercise={exercise}
            key={exercise.id}
            target="editing"
          />
        ))}
      </View>

      <Button
        label="+ Add exercise"
        onPress={() =>
          router.push({
            pathname: "/exercise-picker",
            params: { target: "editing" },
          })
        }
        variant="secondary"
      />
      <Button
        disabled={workout.exercises.length === 0}
        label="Save changes"
        onPress={saveChanges}
        style={styles.saveButton}
      />
      <Button
        label="Cancel editing"
        onPress={closeWithoutSaving}
        variant="ghost"
      />
      <AppText variant="caption" style={styles.disclaimer}>
        Saving updates this workout in place. It does not create a duplicate.
      </AppText>

      {confirmingDelete ? (
        <Card style={styles.deleteConfirmation}>
          <AppText variant="heading">Delete this workout?</AppText>
          <AppText color={colors.mutedStrong}>
            This removes the workout and all of its exercises and sets. This
            action cannot be undone.
          </AppText>
          <Button
            label="Yes, delete workout"
            onPress={deleteSavedWorkout}
            variant="danger"
          />
          <Button
            label="Keep workout"
            onPress={() => setConfirmingDelete(false)}
            variant="ghost"
          />
        </Card>
      ) : (
        <Button
          label="Delete workout"
          onPress={() => setConfirmingDelete(true)}
          style={styles.deleteButton}
          variant="danger"
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 5, marginTop: 28, marginBottom: 22 },
  metrics: { flexDirection: "row", gap: 10 },
  metric: { flex: 1, gap: 4 },
  dateCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginTop: 12,
    backgroundColor: "#10291C",
    borderColor: "#245338",
  },
  dateCopy: { flex: 1, gap: 3 },
  draftNotice: {
    gap: 6,
    marginTop: 12,
    backgroundColor: "#2A2115",
    borderColor: "#5F4926",
  },
  exerciseList: { gap: 12, marginBottom: 12 },
  saveButton: { marginTop: 10 },
  disclaimer: { textAlign: "center", paddingHorizontal: 12 },
  deleteButton: { marginTop: 20 },
  deleteConfirmation: {
    gap: 12,
    marginTop: 20,
    backgroundColor: colors.redSoft,
    borderColor: "#693334",
  },
  notFoundCard: { gap: 8, marginTop: 28 },
});
