import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Card } from "@/components/card";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { AppText } from "@/components/typography";
import { colors, statusColors } from "@/constants/colors";
import { getMuscleName } from "@/domain/model/names";
import {
  musclesById,
  sessionGuidelinesByMuscleId,
  stimulusModel,
} from "@/domain/model/registry";
import {
  calculateWeeklyCompletion,
  sessionsInCurrentWeek,
} from "@/domain/stimulus/calculate";
import { useAppStore } from "@/state/app-store";

export default function MuscleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useAppStore((state) => state.profile);
  const history = useAppStore((state) => state.history);
  const currentWorkout = useAppStore((state) => state.currentWorkout);
  const sessions = sessionsInCurrentWeek(history);
  if (currentWorkout.exercises.length > 0) sessions.push(currentWorkout);
  const completion = calculateWeeklyCompletion(
    sessions,
    stimulusModel,
    profile.trainingDays,
  ).find((muscle) => muscle.muscleId === id);
  const muscle = id ? musclesById.get(id) : undefined;
  const guideline = id ? sessionGuidelinesByMuscleId.get(id) : undefined;
  const contributions = useMemo(() => {
    if (!completion) return [];
    const byExercise = new Map<
      string,
      { name: string; ect: number; workingSets: number; coefficient: number }
    >();
    for (const contribution of completion.contributions) {
      const current = byExercise.get(contribution.exerciseId);
      byExercise.set(contribution.exerciseId, {
        name: contribution.exerciseName,
        ect: (current?.ect ?? 0) + contribution.ect,
        workingSets: (current?.workingSets ?? 0) + contribution.workingSets,
        coefficient: contribution.coefficient,
      });
    }
    return [...byExercise.entries()].sort(([, a], [, b]) => b.ect - a.ect);
  }, [completion]);

  if (!completion || !muscle) {
    return (
      <Screen>
        <AppText variant="title">Muscle not found</AppText>
      </Screen>
    );
  }

  const color = statusColors[completion.status];

  return (
    <Screen>
      <Pressable onPress={() => router.back()} style={styles.back}>
        <AppText color={colors.muted}>← Back</AppText>
      </Pressable>
      <View style={styles.heading}>
        <AppText variant="caption" color={colors.accent}>
          TRANSPARENT SCORE · {muscle.size_class.toUpperCase()}
        </AppText>
        <AppText variant="title">{getMuscleName(muscle.muscle_id)}</AppText>
        <AppText color={colors.muted}>{muscle.name_gr}</AppText>
      </View>

      <Card style={styles.scoreCard}>
        <View style={styles.scoreTop}>
          <View>
            <AppText variant="caption">WEEKLY COMPLETION</AppText>
            <AppText variant="display" color={color}>
              {Math.round(completion.completionRatio * 100)}%
            </AppText>
          </View>
          <View style={styles.ectBlock}>
            <AppText variant="heading">{Math.round(completion.ect)}</AppText>
            <AppText variant="caption">of {completion.targetEct} ECT</AppText>
          </View>
        </View>
        <ProgressBar
          color={color}
          progress={completion.displayRatio / 1.5}
          height={10}
        />
        <AppText variant="caption">
          Bar scale shows up to 150%. Scores above 100% are surplus, not
          automatically better.
        </AppText>
      </Card>

      <SectionHeader title="Where the score came from" />
      {contributions.length === 0 ? (
        <Card style={styles.empty}>
          <AppText variant="heading">No stimulus logged this week</AppText>
          <AppText color={colors.muted}>
            Completed working sets will appear here exercise by exercise.
          </AppText>
        </Card>
      ) : (
        contributions.map(([exerciseId, contribution]) => (
          <Card
            key={exerciseId}
            onPress={() =>
              router.push({
                pathname: "/exercise/[id]",
                params: { id: exerciseId },
              })
            }
            style={styles.contribution}
          >
            <View style={styles.contributionCopy}>
              <AppText variant="label">{contribution.name}</AppText>
              <AppText variant="caption">
                {contribution.workingSets} working sets ×{" "}
                {contribution.coefficient} ECT
              </AppText>
            </View>
            <AppText variant="heading" color={colors.accent}>
              {Math.round(contribution.ect)}
            </AppText>
          </Card>
        ))
      )}

      <SectionHeader title="Model guidance" />
      <Card style={styles.guidance}>
        <View style={styles.guidanceRow}>
          <AppText variant="caption">3-DAY BASE EQUIVALENT</AppText>
          <AppText variant="heading">
            {muscle.base_set_equiv_3_days} sets
          </AppText>
        </View>
        <View style={styles.rule} />
        <View style={styles.guidanceRow}>
          <AppText variant="caption">SESSION SOFT CAP</AppText>
          <AppText variant="heading">
            {guideline?.sessionSoftCapEct ?? "—"} ECT
          </AppText>
        </View>
        <AppText variant="caption">
          The cap triggers a concentration warning only. It never removes or
          discounts earned ECT.
        </AppText>
      </Card>

      <Card style={styles.note}>
        <AppText variant="caption" color={colors.amber}>
          MODEL LIMITATION
        </AppText>
        <AppText>
          Coefficients are research-informed estimated training contribution
          scores—not experimentally validated exact physiological percentages.
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginBottom: 20, alignSelf: "flex-start" },
  heading: { gap: 4, marginBottom: 22 },
  scoreCard: { gap: 14 },
  scoreTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  ectBlock: { alignItems: "flex-end" },
  empty: { gap: 7 },
  contribution: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  contributionCopy: { flex: 1, gap: 3 },
  guidance: { gap: 14 },
  guidanceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rule: { height: 1, backgroundColor: colors.border },
  note: {
    gap: 8,
    marginTop: 18,
    backgroundColor: "#211B13",
    borderColor: "#4D3C22",
  },
});
