import { router } from "expo-router";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { exercisesById } from "@/domain/model/registry";
import type { LoggedExercise, LoggedSet } from "@/domain/model/types";
import { displayWeight, inputWeightToKg } from "@/lib/units";
import { useAppStore, type WorkoutEditorTarget } from "@/state/app-store";
import { colors } from "@/constants/colors";
import { Button } from "./button";
import { Card } from "./card";
import { AppText } from "./typography";

type WorkoutExerciseEditorProps = {
  exercise: LoggedExercise;
  target?: WorkoutEditorTarget;
};

type SetRowProps = WorkoutExerciseEditorProps & {
  set: LoggedSet;
  index: number;
};

function parseNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function SetRow({ exercise, set, index, target = "current" }: SetRowProps) {
  const units = useAppStore((state) => state.profile.units);
  const updateSet = useAppStore((state) => state.updateSet);
  const removeSet = useAppStore((state) => state.removeSet);

  return (
    <View style={[styles.setRow, !set.completed ? styles.inactiveSet : null]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: set.completed }}
        onPress={() =>
          updateSet(exercise.id, set.id, { completed: !set.completed }, target)
        }
        style={[styles.check, set.completed ? styles.checkActive : null]}
      >
        <AppText
          variant="caption"
          color={set.completed ? colors.accentInk : colors.muted}
        >
          {set.completed ? "✓" : `${index + 1}`}
        </AppText>
      </Pressable>
      <TextInput
        accessibilityLabel={`Set ${index + 1} weight`}
        keyboardType="decimal-pad"
        onChangeText={(value) =>
          updateSet(
            exercise.id,
            set.id,
            { weightKg: inputWeightToKg(parseNumber(value), units) },
            target,
          )
        }
        placeholder="—"
        placeholderTextColor={colors.muted}
        style={styles.numberInput}
        value={displayWeight(set.weightKg, units)}
      />
      <TextInput
        accessibilityLabel={`Set ${index + 1} reps`}
        keyboardType="number-pad"
        onChangeText={(value) =>
          updateSet(exercise.id, set.id, { reps: parseNumber(value) }, target)
        }
        placeholder="—"
        placeholderTextColor={colors.muted}
        style={styles.numberInput}
        value={set.reps === null ? "" : `${set.reps}`}
      />
      <Pressable
        accessibilityLabel={`Toggle set ${index + 1} warm-up`}
        accessibilityRole="button"
        onPress={() =>
          updateSet(exercise.id, set.id, { isWarmup: !set.isWarmup }, target)
        }
        style={[styles.warmup, set.isWarmup ? styles.warmupActive : null]}
      >
        <AppText
          variant="caption"
          color={set.isWarmup ? colors.amber : colors.muted}
        >
          W
        </AppText>
      </Pressable>
      <Pressable
        accessibilityLabel={`Remove set ${index + 1}`}
        hitSlop={10}
        onPress={() => removeSet(exercise.id, set.id, target)}
      >
        <AppText color={colors.muted}>×</AppText>
      </Pressable>
    </View>
  );
}

export function WorkoutExerciseEditor({
  exercise,
  target = "current",
}: WorkoutExerciseEditorProps) {
  const units = useAppStore((state) => state.profile.units);
  const addSet = useAppStore((state) => state.addSet);
  const removeExercise = useAppStore((state) => state.removeExercise);
  const updateNotes = useAppStore((state) => state.updateExerciseNotes);
  const modelExercise = exercisesById.get(exercise.exerciseId);

  if (!modelExercise) return null;

  return (
    <Card style={styles.exerciseCard}>
      <View style={styles.exerciseHeading}>
        <Pressable
          style={styles.exerciseCopy}
          onPress={() =>
            router.push({
              pathname: "/exercise/[id]",
              params: { id: modelExercise.exercise_id, target },
            })
          }
        >
          <AppText variant="heading">{modelExercise.name}</AppText>
          <AppText variant="caption">
            {modelExercise.equipment} · {modelExercise.confidence} confidence
          </AppText>
        </Pressable>
        <Pressable
          accessibilityLabel={`Remove ${modelExercise.name}`}
          hitSlop={10}
          onPress={() => removeExercise(exercise.id, target)}
        >
          <AppText color={colors.muted}>×</AppText>
        </Pressable>
      </View>

      <View style={styles.tableHeader}>
        <AppText variant="caption" style={styles.setLabel}>
          SET
        </AppText>
        <AppText variant="caption" style={styles.inputLabel}>
          {units.toUpperCase()}
        </AppText>
        <AppText variant="caption" style={styles.inputLabel}>
          REPS
        </AppText>
        <AppText variant="caption" style={styles.warmupLabel}>
          WARM
        </AppText>
        <View style={styles.deleteSpacer} />
      </View>

      {exercise.sets.map((set, index) => (
        <SetRow
          exercise={exercise}
          index={index}
          key={set.id}
          set={set}
          target={target}
        />
      ))}

      <View style={styles.setActions}>
        <Button
          label="+ Working set"
          onPress={() => addSet(exercise.id, false, target)}
          variant="secondary"
          style={styles.flexButton}
        />
        <Button
          label="+ Warm-up"
          onPress={() => addSet(exercise.id, true, target)}
          variant="ghost"
          style={styles.flexButton}
        />
      </View>

      <TextInput
        multiline
        onChangeText={(value) => updateNotes(exercise.id, value, target)}
        placeholder="Optional notes"
        placeholderTextColor={colors.muted}
        style={styles.notesInput}
        value={exercise.notes}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  exerciseCard: { gap: 12 },
  exerciseHeading: {
    flexDirection: "row",
    gap: 14,
    justifyContent: "space-between",
  },
  exerciseCopy: { flex: 1, gap: 3 },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 2,
  },
  setRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  inactiveSet: { opacity: 0.42 },
  check: {
    width: 34,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  checkActive: { backgroundColor: colors.accent },
  numberInput: {
    flex: 1,
    minWidth: 65,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    textAlign: "center",
    fontSize: 15,
    fontWeight: "700",
  },
  warmup: {
    width: 48,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceRaised,
  },
  warmupActive: { borderWidth: 1, borderColor: colors.amber },
  setLabel: { width: 34, textAlign: "center" },
  inputLabel: { flex: 1, minWidth: 65, textAlign: "center" },
  warmupLabel: { width: 48, textAlign: "center" },
  deleteSpacer: { width: 10 },
  setActions: { flexDirection: "row", gap: 8 },
  flexButton: { flex: 1, paddingHorizontal: 8 },
  notesInput: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontSize: 14,
  },
});
