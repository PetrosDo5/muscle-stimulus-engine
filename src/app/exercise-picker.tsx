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
import {
  exerciseCategoryOrder,
  exerciseSubcategoryOrder,
} from "@/domain/model/taxonomy";
import type { Exercise } from "@/domain/model/types";
import { canUseExercise } from "@/features/access/access-control";
import { useAppStore } from "@/state/app-store";

export function ExerciseResult({
  exercise,
  favorite,
  onOpen,
  onFavorite,
  locked = false,
}: {
  exercise: Exercise;
  favorite: boolean;
  onOpen: () => void;
  onFavorite: () => void;
  locked?: boolean;
}) {
  const primary = Object.entries(exercise.ect_per_working_set)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 2)
    .map(([muscle]) => muscle.replaceAll("_", " "))
    .join(" · ");
  const shortDescription = getExerciseShortDescription(exercise.description);

  return (
    <Card onPress={onOpen} style={styles.resultCard}>
      <View style={styles.resultCopy}>
        <AppText variant="heading">{exercise.name}</AppText>
        <AppText variant="caption" color={colors.accent}>
          {exercise.category} · {exercise.subcategory}
        </AppText>
        <AppText variant="caption">
          {exercise.equipment} · {exercise.movement_pattern}
        </AppText>
        <AppText
          color={colors.muted}
          numberOfLines={2}
          style={styles.shortDescription}
        >
          {shortDescription}
        </AppText>
        <View style={styles.resultFooter}>
          <AppText variant="caption" color={colors.lime}>
            {primary}
          </AppText>
          {locked ? (
            <PremiumBadge label="LOCKED" />
          ) : (
            <View style={styles.detailsPill}>
              <AppText variant="caption" color={colors.accent}>
                View details →
              </AppText>
            </View>
          )}
        </View>
      </View>
      <Pressable
        accessibilityLabel={
          favorite ? "Remove from favorites" : "Add to favorites"
        }
        hitSlop={10}
        onPress={(event) => {
          event.stopPropagation();
          onFavorite();
        }}
        style={styles.star}
      >
        <AppText color={favorite ? colors.lime : colors.muted}>
          {favorite ? "★" : "☆"}
        </AppText>
      </Pressable>
    </Card>
  );
}

export default function ExercisePickerScreen() {
  const { target } = useLocalSearchParams<{ target?: string }>();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [subcategory, setSubcategory] = useState("All");
  const favorites = useAppStore((state) => state.favoriteExerciseIds);
  const toggleFavorite = useAppStore((state) => state.toggleFavorite);
  const editingWorkout = useAppStore((state) => state.editingWorkout);
  const access = useAppStore((state) => state.access);
  const exerciseAccessCatalog = useAppStore(
    (state) => state.exerciseAccessCatalog,
  );
  const editorTarget = target === "editing" ? "editing" : "current";
  const availableExercises = useMemo(() => {
    if (editorTarget !== "editing" || editingWorkout?.modelVersion !== "0.1") {
      return stimulusModel.exercises.filter(
        (exercise) => exerciseAccessCatalog[exercise.exercise_id]?.isActive,
      );
    }
    return stimulusModel.exercises.filter(
      (exercise) =>
        Number(exercise.exercise_id.slice(2)) <= 120 &&
        exerciseAccessCatalog[exercise.exercise_id]?.isActive,
    );
  }, [editingWorkout?.modelVersion, editorTarget, exerciseAccessCatalog]);
  const categories = useMemo(() => {
    const available = new Set(
      availableExercises.map((exercise) => exercise.category),
    );
    return [
      "All",
      ...exerciseCategoryOrder.filter((item) => available.has(item)),
    ];
  }, [availableExercises]);
  const subcategories = useMemo(() => {
    if (category === "All") return [];
    const available = new Set(
      availableExercises
        .filter((exercise) => exercise.category === category)
        .map((exercise) => exercise.subcategory),
    );
    return [
      "All",
      ...(exerciseSubcategoryOrder[category] ?? []).filter((item) =>
        available.has(item),
      ),
    ];
  }, [availableExercises, category]);
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return availableExercises
      .filter(
        (exercise) => category === "All" || exercise.category === category,
      )
      .filter(
        (exercise) =>
          subcategory === "All" || exercise.subcategory === subcategory,
      )
      .filter(
        (exercise) =>
          normalized === "" ||
          `${exercise.name} ${exercise.category} ${exercise.subcategory} ${exercise.equipment} ${exercise.movement_pattern} ${exercise.description}`
            .toLowerCase()
            .includes(normalized),
      )
      .sort((a, b) => {
        const favoriteDifference =
          Number(favorites.includes(b.exercise_id)) -
          Number(favorites.includes(a.exercise_id));
        return favoriteDifference || a.name.localeCompare(b.name);
      });
  }, [availableExercises, category, favorites, query, subcategory]);

  function openExercise(exerciseId: string) {
    router.push({
      pathname: "/exercise/[id]",
      params: { id: exerciseId, target: editorTarget },
    });
  }

  return (
    <Screen
      contentStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      scroll={false}
    >
      <View style={styles.heading}>
        <View>
          <AppText variant="caption" color={colors.accent}>
            {availableExercises.length} EXERCISES · MODEL{" "}
            {stimulusModel.model_version}
          </AppText>
          <AppText variant="title">
            {editorTarget === "editing"
              ? "Add to saved workout"
              : "Choose an exercise"}
          </AppText>
        </View>
        <Pressable onPress={() => router.back()}>
          <AppText color={colors.muted}>Close</AppText>
        </Pressable>
      </View>
      <TextInput
        autoFocus
        onChangeText={setQuery}
        placeholder="Search movement or equipment"
        placeholderTextColor={colors.muted}
        style={styles.search}
        value={query}
      />
      <FlatList
        contentContainerStyle={styles.categoryList}
        data={categories}
        horizontal
        keyExtractor={(item) => item}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <OptionChip
            label={item}
            onPress={() => {
              setCategory(item);
              setSubcategory("All");
            }}
            selected={category === item}
          />
        )}
        showsHorizontalScrollIndicator={false}
        style={styles.categories}
        testID="exercise-category-list"
      />
      {subcategories.length > 0 ? (
        <FlatList
          contentContainerStyle={styles.subcategoryList}
          data={subcategories}
          horizontal
          key={category}
          keyExtractor={(item) => item}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <OptionChip
              label={item}
              onPress={() => setSubcategory(item)}
              selected={subcategory === item}
            />
          )}
          showsHorizontalScrollIndicator={false}
          style={styles.subcategories}
          testID="exercise-subcategory-list"
        />
      ) : null}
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
        renderItem={({ item }) => (
          <ExerciseResult
            exercise={item}
            favorite={favorites.includes(item.exercise_id)}
            locked={
              !canUseExercise(access, exerciseAccessCatalog, item.exercise_id)
            }
            onOpen={() => openExercise(item.exercise_id)}
            onFavorite={() => toggleFavorite(item.exercise_id)}
          />
        )}
        style={styles.resultsList}
        testID="exercise-results-list"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: 0 },
  heading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    marginBottom: 18,
  },
  search: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 16,
    fontSize: 16,
    fontWeight: "600",
  },
  categories: {
    flexGrow: 0,
    flexShrink: 0,
    height: 50,
    marginVertical: 12,
  },
  subcategories: {
    flexGrow: 0,
    flexShrink: 0,
    height: 46,
    marginBottom: 12,
  },
  categoryList: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 2,
    paddingRight: 12,
  },
  subcategoryList: {
    alignItems: "center",
    gap: 8,
    paddingBottom: 2,
    paddingRight: 12,
  },
  resultsList: { flex: 1 },
  results: { gap: 9, paddingBottom: 40 },
  resultCard: { flexDirection: "row", gap: 10, padding: 15 },
  resultCopy: { flex: 1, gap: 3 },
  shortDescription: { fontSize: 13, lineHeight: 18, marginTop: 4 },
  resultFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginTop: 5,
  },
  detailsPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  star: { width: 34, alignItems: "center", paddingTop: 3 },
});
