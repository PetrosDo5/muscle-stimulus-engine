import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { PremiumBadge } from "@/components/access-gates";
import { Card } from "@/components/card";
import { OptionChip } from "@/components/option-chip";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { getExerciseShortDescription } from "@/domain/model/descriptions";
import { stimulusModel } from "@/domain/model/registry";
import { exerciseCategoryOrder } from "@/domain/model/taxonomy";
import { canUseExercise } from "@/features/access/access-control";
import { addProgramExercise } from "@/services/supabase/programs";
import { useAppStore } from "@/state/app-store";

export default function ProgramExercisePickerScreen() {
  const { dayId } = useLocalSearchParams<{
    dayId: string;
    programId: string;
  }>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const access = useAppStore((state) => state.access);
  const catalog = useAppStore((state) => state.exerciseAccessCatalog);
  const activeExercises = useMemo(
    () =>
      stimulusModel.exercises.filter(
        (exercise) => catalog[exercise.exercise_id]?.isActive,
      ),
    [catalog],
  );
  const categories = useMemo(() => {
    const available = new Set(
      activeExercises.map((exercise) => exercise.category),
    );
    return [
      "All",
      ...exerciseCategoryOrder.filter((item) => available.has(item)),
    ];
  }, [activeExercises]);
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return activeExercises
      .filter(
        (exercise) => category === "All" || exercise.category === category,
      )
      .filter(
        (exercise) =>
          !normalized ||
          `${exercise.name} ${exercise.category} ${exercise.subcategory} ${exercise.equipment} ${exercise.description}`
            .toLowerCase()
            .includes(normalized),
      )
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [activeExercises, category, query]);

  async function selectExercise(exerciseId: string) {
    if (!dayId || busyId) return;
    const allowed = canUseExercise(access, catalog, exerciseId);
    if (!allowed) {
      router.push("/subscription");
      return;
    }
    setBusyId(exerciseId);
    setError("");
    try {
      await addProgramExercise(dayId, exerciseId);
      router.back();
    } catch (addError: unknown) {
      setError(
        addError instanceof Error
          ? addError.message
          : "The exercise could not be added.",
      );
      setBusyId("");
    }
  }

  return (
    <Screen
      contentStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      scroll={false}
      testID="program-exercise-picker"
    >
      <View style={styles.heading}>
        <View style={styles.copy}>
          <AppText variant="caption" color={colors.accent}>
            {activeExercises.length} ACTIVE EXERCISES
          </AppText>
          <AppText variant="title">Add to training day</AppText>
        </View>
        <Pressable hitSlop={12} onPress={() => router.back()}>
          <AppText color={colors.muted}>Close</AppText>
        </Pressable>
      </View>

      {error ? (
        <Card style={styles.errorCard}>
          <AppText variant="label" color={colors.red}>
            COULD NOT ADD EXERCISE
          </AppText>
          <AppText>{error}</AppText>
        </Card>
      ) : null}

      <TextInput
        autoFocus
        onChangeText={setQuery}
        placeholder="Search movement or equipment"
        placeholderTextColor={colors.muted}
        style={styles.search}
        value={query}
      />
      <FlatList
        contentContainerStyle={styles.categories}
        data={categories}
        horizontal
        keyExtractor={(item) => item}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <OptionChip
            label={item}
            onPress={() => setCategory(item)}
            selected={category === item}
          />
        )}
        showsHorizontalScrollIndicator={false}
        style={styles.categoryList}
      />
      <FlatList
        contentContainerStyle={styles.results}
        data={results}
        keyExtractor={(item) => item.exercise_id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Card>
            <AppText variant="heading">No matching exercises</AppText>
          </Card>
        }
        renderItem={({ item }) => {
          const locked = !canUseExercise(access, catalog, item.exercise_id);
          return (
            <Card
              onPress={() => void selectExercise(item.exercise_id)}
              style={styles.exerciseCard}
            >
              <View style={styles.copy}>
                <AppText variant="heading">{item.name}</AppText>
                <AppText variant="caption" color={colors.accent}>
                  {item.category} · {item.subcategory}
                </AppText>
                <AppText variant="caption" color={colors.muted}>
                  {item.equipment} · {item.movement_pattern}
                </AppText>
                <AppText color={colors.muted} numberOfLines={2}>
                  {getExerciseShortDescription(item.description)}
                </AppText>
              </View>
              {locked ? (
                <PremiumBadge label="LOCKED" />
              ) : (
                <AppText variant="label" color={colors.accent}>
                  {busyId === item.exercise_id ? "Adding…" : "Add +"}
                </AppText>
              )}
            </Card>
          );
        }}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { maxWidth: 1080 },
  heading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 14,
  },
  copy: { flex: 1, gap: 4 },
  search: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  categoryList: { flexGrow: 0, marginVertical: 12 },
  categories: { gap: 7 },
  results: { gap: 10, paddingBottom: 32 },
  exerciseCard: { flexDirection: "row", alignItems: "center", gap: 14 },
  errorCard: {
    gap: 6,
    marginBottom: 12,
    backgroundColor: "#35191A",
    borderColor: "#663031",
  },
});
