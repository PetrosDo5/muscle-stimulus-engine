import { router } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { MuscleRow } from "@/components/muscle-row";
import { OptionChip } from "@/components/option-chip";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { StatusPill } from "@/components/status-pill";
import { AppText } from "@/components/typography";
import { colors, statusColors } from "@/constants/colors";
import { stimulusModel } from "@/domain/model/registry";
import type { MuscleCompletionStatus } from "@/domain/model/types";
import {
  calculateWeeklyCompletion,
  sessionsInCurrentWeek,
} from "@/domain/stimulus/calculate";
import { useAppStore } from "@/state/app-store";

type Filter = "all" | MuscleCompletionStatus;

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "minimal", label: "Not started" },
  { value: "under", label: "Building" },
  { value: "onTarget", label: "On target" },
  { value: "over", label: "Above target" },
];

export default function MusclesScreen() {
  const [filter, setFilter] = useState<Filter>("all");
  const trainingDays = useAppStore((state) => state.profile.trainingDays);
  const history = useAppStore((state) => state.history);
  const currentWorkout = useAppStore((state) => state.currentWorkout);
  const completion = useMemo(() => {
    const sessions = sessionsInCurrentWeek(history);
    if (currentWorkout.exercises.length > 0) sessions.push(currentWorkout);
    return calculateWeeklyCompletion(sessions, stimulusModel, trainingDays);
  }, [currentWorkout, history, trainingDays]);
  const visible = completion
    .filter((muscle) => filter === "all" || muscle.status === filter)
    .sort((a, b) => a.completionRatio - b.completionRatio);
  const onTarget = completion.filter(
    (muscle) => muscle.status === "onTarget",
  ).length;
  const needWork = completion.filter(
    (muscle) => muscle.status === "minimal" || muscle.status === "under",
  ).length;
  const hasStimulus = completion.some((muscle) => muscle.ect > 0);

  return (
    <Screen testID="muscles-screen">
      <PageHeader
        badge={`${trainingDays}-day target`}
        description="See where this week’s completed working sets went, muscle by muscle. Tap any region for the full exercise breakdown."
        eyebrow="Weekly muscle map"
        title="Know what you’ve covered—and what you haven’t."
      />

      <View style={styles.summaryGrid}>
        <Card style={styles.summaryCard}>
          <AppText variant="display" color={colors.amber}>
            {needWork}
          </AppText>
          <AppText variant="label">STILL BUILDING</AppText>
          <AppText variant="caption">
            Below 80% of this week’s target range
          </AppText>
        </Card>
        <Card style={styles.summaryCard}>
          <AppText variant="display" color={colors.accent}>
            {onTarget}
          </AppText>
          <AppText variant="label">ON TARGET</AppText>
          <AppText variant="caption">Inside the 80–110% range</AppText>
        </Card>
      </View>

      <ExplainerCard
        description={
          hasStimulus
            ? "A percentage compares logged stimulus with this week’s target. It is not a growth, recovery, or workout-quality score."
            : "Everything starts at 0% until you save a workout. As working sets are logged, each exercise adds stimulus to the regions it trains."
        }
        symbol="i"
        title={
          hasStimulus
            ? "How to read the percentages"
            : "Your map is ready to fill"
        }
        tone={hasStimulus ? "neutral" : "blue"}
        style={styles.explainer}
      >
        <View style={styles.legend}>
          {(
            [
              ["minimal", "Not started"],
              ["under", "Building"],
              ["onTarget", "On target"],
              ["over", "Above target"],
            ] as const
          ).map(([status, label]) => (
            <StatusPill
              key={status}
              color={statusColors[status]}
              compact
              label={label}
            />
          ))}
        </View>
      </ExplainerCard>

      <SectionHeader
        description="Lowest coverage appears first. Use filters to focus the list."
        eyebrow="All regions"
        title="This week’s coverage"
        detail={`${visible.length} shown`}
      />
      <View style={styles.filters}>
        {filters.map((item) => (
          <OptionChip
            key={item.value}
            label={item.label}
            selected={filter === item.value}
            onPress={() => setFilter(item.value)}
          />
        ))}
      </View>

      <View style={styles.list}>
        {visible.map((muscle) => (
          <MuscleRow
            completion={muscle}
            key={muscle.muscleId}
            onPress={() =>
              router.push({
                pathname: "/muscle/[id]",
                params: { id: muscle.muscleId },
              })
            }
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  summaryCard: { flex: 1, minWidth: 220, gap: 5 },
  explainer: { marginTop: 12 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8,
  },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 16 },
  list: { gap: 8 },
});
