import { router } from "expo-router";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { FeatureGate, LockedFeatureCard } from "@/components/access-gates";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { OptionChip } from "@/components/option-chip";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { StatusPill } from "@/components/status-pill";
import { AppText } from "@/components/typography";
import { colors, statusColors } from "@/constants/colors";
import { getMuscleName } from "@/domain/model/names";
import { exercisesById, stimulusModel } from "@/domain/model/registry";
import type { WorkoutSession } from "@/domain/model/types";
import {
  buildCompletedWeekAverage,
  buildMonthToDateComparison,
  buildWeeklyTrend,
  buildWeekToDateComparison,
  calculateCurrentWeekCoverage,
  calculateTrainingTotals,
  compareWeekToDateMuscleStimulus,
  formatPeriodDayRange,
  percentageChange,
  type PeriodComparison,
} from "@/domain/progress/analytics";
import { canUseFeature } from "@/features/access/access-control";
import { displayWeight } from "@/lib/units";
import { useAppStore, type Units } from "@/state/app-store";

type ExerciseRecord = {
  exerciseId: string;
  maxWeightKg: number;
  date: string;
};

type TrendWindow = 4 | 8 | 12;

function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits,
  }).format(value);
}

function formatVolume(valueKgReps: number, units: Units): string {
  const converted = units === "lb" ? valueKgReps * 2.2046226218 : valueKgReps;
  return `${formatNumber(converted)} ${units}·reps`;
}

function formatDelta(current: number, previous: number): string {
  const change = percentageChange(current, previous);
  if (change === null) return "First data";
  if (change === 0) return "No change";
  return `${change > 0 ? "+" : ""}${formatNumber(change, 1)}%`;
}

function MetricComparison({
  label,
  explanation,
  current,
  previous,
  formatter = (value) => formatNumber(value),
}: {
  label: string;
  explanation: string;
  current: number;
  previous: number;
  formatter?: (value: number) => string;
}) {
  return (
    <View style={styles.comparisonRow}>
      <View style={styles.comparisonCopy}>
        <AppText variant="label">{label}</AppText>
        <AppText variant="caption" color={colors.muted}>
          {formatter(current)} now · {formatter(previous)} before
        </AppText>
        <AppText variant="caption" color={colors.muted}>
          {explanation}
        </AppText>
      </View>
      <View style={styles.deltaPill}>
        <AppText variant="label" color={colors.blue}>
          {formatDelta(current, previous)}
        </AppText>
      </View>
    </View>
  );
}

function ComparisonCard({
  title,
  comparison,
  units,
}: {
  title: string;
  comparison: PeriodComparison;
  units: Units;
}) {
  const sessionDifference =
    comparison.current.totals.sessions - comparison.previous.totals.sessions;
  const summary =
    comparison.current.totals.sessions === 0 &&
    comparison.previous.totals.sessions === 0
      ? "There are no completed workouts in either comparison window yet."
      : sessionDifference === 0
        ? "You completed the same number of workouts in both windows."
        : `You completed ${Math.abs(sessionDifference)} ${
            Math.abs(sessionDifference) === 1 ? "workout" : "workouts"
          } ${sessionDifference > 0 ? "more" : "fewer"} in the current window.`;

  return (
    <Card style={styles.analysisCard}>
      <View style={styles.analysisHeading}>
        <View style={styles.comparisonCopy}>
          <AppText variant="heading">{title}</AppText>
          <AppText variant="caption" color={colors.muted}>
            {formatPeriodDayRange(comparison.current)} compared with the same
            elapsed days before
          </AppText>
        </View>
        <StatusPill color={colors.blue} compact label="Like for like" />
      </View>
      <AppText color={colors.inkSoft}>{summary}</AppText>
      <MetricComparison
        current={comparison.current.totals.sessions}
        explanation="Only saved, completed workouts."
        label="Completed workouts"
        previous={comparison.previous.totals.sessions}
      />
      <MetricComparison
        current={comparison.current.totals.workingSets}
        explanation="Completed sets that were not marked as warm-ups."
        label="Working sets"
        previous={comparison.previous.totals.workingSets}
      />
      <MetricComparison
        current={comparison.current.totals.volumeKgReps}
        explanation="Weight × reps, only when both values were recorded."
        formatter={(value) => formatVolume(value, units)}
        label="Recorded load volume"
        previous={comparison.previous.totals.volumeKgReps}
      />
      <AppText variant="caption" color={colors.muted}>
        A higher number is not automatically better. Use this card to spot a
        change in training activity, not to score workout quality.
      </AppText>
    </Card>
  );
}

function MetricCard({
  value,
  label,
  help,
  color = colors.ink,
}: {
  value: string;
  label: string;
  help: string;
  color?: string;
}) {
  return (
    <Card style={styles.metric}>
      <AppText variant="display" color={color}>
        {value}
      </AppText>
      <AppText variant="label">{label}</AppText>
      <AppText variant="caption" color={colors.muted}>
        {help}
      </AppText>
    </Card>
  );
}

function getRecords(history: WorkoutSession[]): ExerciseRecord[] {
  const recordsByExercise = new Map<string, ExerciseRecord>();
  for (const workout of [...history].reverse()) {
    for (const loggedExercise of workout.exercises) {
      for (const set of loggedExercise.sets) {
        if (!set.completed || set.isWarmup || set.weightKg === null) continue;
        const record = recordsByExercise.get(loggedExercise.exerciseId);
        if (!record || set.weightKg >= record.maxWeightKg) {
          recordsByExercise.set(loggedExercise.exerciseId, {
            exerciseId: loggedExercise.exerciseId,
            maxWeightKg: set.weightKg,
            date: workout.startedAt,
          });
        }
      }
    }
  }
  return [...recordsByExercise.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
}

export default function ProgressScreen() {
  return (
    <FeatureGate
      feature="progress_tracking"
      fallback={
        <Screen testID="progress-screen">
          <PageHeader
            badge="Free plan"
            description="Your current-week muscle map is included. Premium adds long-term comparisons and trends from your complete history."
            eyebrow="Progress, explained"
            title="See what your training is doing over time."
          />
          <ExplainerCard
            description="Log working sets, check this week’s muscle coverage, and use the map to decide what needs attention next."
            eyebrow="Available now"
            symbol="✓"
            title="Your weekly signal stays Free"
          >
            <Button
              label="Open this week’s muscle map"
              onPress={() => router.push("/(tabs)/muscles")}
              variant="secondary"
            />
          </ExplainerCard>
          <SectionHeader
            description="Premium uses completed workout history—never invented estimates."
            eyebrow="Long-term view"
            title="What Premium adds"
          />
          <View style={styles.previewGrid}>
            <Card style={styles.previewCard}>
              <AppText variant="label" color={colors.blue}>
                COMPARE
              </AppText>
              <AppText variant="heading">Week to week</AppText>
              <AppText variant="caption">
                Same elapsed days, so a partial week is not compared with a
                complete one.
              </AppText>
            </Card>
            <Card style={styles.previewCard}>
              <AppText variant="label" color={colors.accent}>
                UNDERSTAND
              </AppText>
              <AppText variant="heading">Muscle coverage</AppText>
              <AppText variant="caption">
                See which regions are building, on target, or above the weekly
                range.
              </AppText>
            </Card>
            <Card style={styles.previewCard}>
              <AppText variant="label" color={colors.gold}>
                FOLLOW
              </AppText>
              <AppText variant="heading">Trends and PRs</AppText>
              <AppText variant="caption">
                Review working-set consistency and your highest recorded loads.
              </AppText>
            </Card>
          </View>
          <LockedFeatureCard
            description="Unlock complete history, clear weekly and monthly comparisons, 4/8/12-week trends, muscle coverage, and recorded-load PRs."
            title="Unlock long-term progress"
          />
          <Button
            label="Learn how stimulus scoring works"
            onPress={() => router.push("/guide")}
            style={styles.guideButton}
            variant="ghost"
          />
        </Screen>
      }
    >
      <PremiumProgressScreen />
    </FeatureGate>
  );
}

function PremiumProgressScreen() {
  const history = useAppStore((state) => state.history);
  const units = useAppStore((state) => state.profile.units);
  const trainingDays = useAppStore((state) => state.profile.trainingDays);
  const access = useAppStore((state) => state.access);
  const [window, setWindow] = useState<TrendWindow>(8);
  const now = useMemo(() => new Date(), []);
  const totals = useMemo(
    () => calculateTrainingTotals(history, stimulusModel),
    [history],
  );
  const records = useMemo(() => getRecords(history), [history]);
  const weekComparison = useMemo(
    () => buildWeekToDateComparison(history, stimulusModel, now),
    [history, now],
  );
  const monthComparison = useMemo(
    () => buildMonthToDateComparison(history, stimulusModel, now),
    [history, now],
  );
  const weeklyTrend = useMemo(
    () => buildWeeklyTrend(history, stimulusModel, window, now),
    [history, now, window],
  );
  const completedWeekAverage = useMemo(
    () => buildCompletedWeekAverage(history, stimulusModel, window, now),
    [history, now, window],
  );
  const muscleComparison = useMemo(
    () =>
      compareWeekToDateMuscleStimulus(history, stimulusModel, now)
        .filter((item) => item.currentEct > 0 || item.previousEct > 0)
        .sort(
          (left, right) =>
            Math.max(right.currentEct, right.previousEct) -
            Math.max(left.currentEct, left.previousEct),
        )
        .slice(0, 6),
    [history, now],
  );
  const coverage = useMemo(
    () =>
      calculateCurrentWeekCoverage(history, stimulusModel, trainingDays, now),
    [history, now, trainingDays],
  );
  const coverageSummary = useMemo(
    () => ({
      onTarget: coverage.filter((item) => item.status === "onTarget").length,
      under: coverage.filter(
        (item) => item.status === "minimal" || item.status === "under",
      ).length,
      over: coverage.filter((item) => item.status === "over").length,
      lowest: [...coverage]
        .sort((a, b) => a.completionRatio - b.completionRatio)
        .slice(0, 3),
      highest: [...coverage]
        .sort((a, b) => b.completionRatio - a.completionRatio)
        .slice(0, 3),
    }),
    [coverage],
  );
  const maxTrendSets = Math.max(
    1,
    ...weeklyTrend.map((item) => item.totals.workingSets),
  );
  const canCompareWeeks = canUseFeature(access, "weekly_comparisons");
  const canCompareMonths = canUseFeature(access, "monthly_comparisons");
  const canUseCharts = canUseFeature(access, "advanced_charts");
  const canSeeBalance = canUseFeature(access, "muscle_balance");
  const thisWeekSessions = weekComparison.current.totals.sessions;
  const leadInsight =
    history.length === 0
      ? {
          title: "Your progress story starts with one saved workout.",
          description:
            "Complete a workout and this page will turn your real training history into comparisons, trends, and muscle coverage.",
          tone: "blue" as const,
          symbol: "1",
        }
      : thisWeekSessions === 0
        ? {
            title:
              "Nothing is missing—this week simply has no saved workout yet.",
            description:
              "Your older records are safe below. Log a workout when you are ready to start this week’s comparison.",
            tone: "neutral" as const,
            symbol: "→",
          }
        : coverageSummary.onTarget > 0
          ? {
              title: `${coverageSummary.onTarget} muscle ${coverageSummary.onTarget === 1 ? "region is" : "regions are"} on target this week.`,
              description: `${coverageSummary.under} are still building toward their range. Open the muscle map for the exercise-by-exercise breakdown.`,
              tone: "accent" as const,
              symbol: "✓",
            }
          : {
              title: "Your week is in progress.",
              description: `${coverageSummary.under} regions are still building toward their target range. This is normal early in a training week.`,
              tone: "amber" as const,
              symbol: "↗",
            };

  return (
    <Screen testID="progress-screen">
      <PageHeader
        badge="Premium"
        description="Turn completed workouts into clear comparisons, trends, and weekly muscle coverage—without pretending the data predicts muscle growth."
        eyebrow="Your progress"
        title="Understand what changed, and why."
      />

      <ExplainerCard
        description={leadInsight.description}
        eyebrow="Start here"
        symbol={leadInsight.symbol}
        title={leadInsight.title}
        tone={leadInsight.tone}
      >
        <View style={styles.actionRow}>
          <Button
            label="Open muscle map"
            onPress={() => router.push("/(tabs)/muscles")}
            style={styles.actionButton}
            variant="secondary"
          />
          <Button
            label="How scoring works"
            onPress={() => router.push("/guide")}
            style={styles.actionButton}
            variant="ghost"
          />
        </View>
      </ExplainerCard>

      <SectionHeader
        description="All-time totals from saved workouts. These describe what you logged, not the quality of your training."
        eyebrow="Your record"
        title="The big picture"
      />
      <View style={styles.metrics}>
        <MetricCard
          help="Completed workouts"
          label="SESSIONS"
          value={`${totals.sessions}`}
        />
        <MetricCard
          color={colors.accent}
          help="Completed, non-warm-up sets"
          label="WORKING SETS"
          value={`${totals.workingSets}`}
        />
        <MetricCard
          color={colors.gold}
          help="Sets with a saved weight"
          label="WEIGHTED SETS"
          value={`${totals.weightedSets}`}
        />
      </View>
      <Button
        label={`Open workout calendar · ${history.length} saved`}
        onPress={() => router.push("/(tabs)/workouts")}
        style={styles.calendarButton}
        variant="secondary"
      />

      {canCompareWeeks || canCompareMonths ? (
        <>
          <SectionHeader
            description="Each card compares the same number of elapsed days, so an unfinished period is not measured against a complete one."
            eyebrow="Like-for-like"
            title="What changed over time"
          />
          <View style={styles.comparisonGrid}>
            {canCompareWeeks ? (
              <View style={styles.comparisonColumn}>
                <AppText variant="caption" color={colors.accent}>
                  THIS WEEK VS LAST WEEK
                </AppText>
                <ComparisonCard
                  comparison={weekComparison}
                  title="Week to date"
                  units={units}
                />
              </View>
            ) : null}
            {canCompareMonths ? (
              <View style={styles.comparisonColumn}>
                <AppText variant="caption" color={colors.blue}>
                  THIS MONTH VS LAST MONTH
                </AppText>
                <ComparisonCard
                  comparison={monthComparison}
                  title="Month to date"
                  units={units}
                />
              </View>
            ) : null}
          </View>
        </>
      ) : null}

      {canUseCharts ? (
        <>
          <SectionHeader
            description="A consistency view of completed working sets. The current partial week is shown but excluded from the average."
            eyebrow="Training rhythm"
            title="Working sets by week"
            detail={`${window}-week view`}
          />
          <View style={styles.windowOptions}>
            {([4, 8, 12] as TrendWindow[]).map((value) => (
              <OptionChip
                key={value}
                label={`${value} weeks`}
                onPress={() => setWindow(value)}
                selected={window === value}
              />
            ))}
          </View>
          <Card style={styles.chartCard}>
            <View style={styles.chartSummary}>
              <View style={styles.comparisonCopy}>
                <AppText variant="caption">COMPLETED-WEEK AVERAGE</AppText>
                <AppText variant="title" color={colors.accent}>
                  {formatNumber(completedWeekAverage.workingSets, 1)} sets/week
                </AppText>
              </View>
              <StatusPill
                color={colors.gold}
                compact
                label="Current week is partial"
              />
            </View>
            <View style={styles.chart}>
              {weeklyTrend.map((period) => (
                <View key={period.start.toISOString()} style={styles.barColumn}>
                  <AppText variant="caption">
                    {period.totals.workingSets}
                  </AppText>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.bar,
                        period.isCurrentWeek ? styles.currentBar : null,
                        {
                          height:
                            period.totals.workingSets === 0
                              ? "0%"
                              : `${Math.max(
                                  4,
                                  (period.totals.workingSets / maxTrendSets) *
                                    100,
                                )}%`,
                        },
                      ]}
                    />
                  </View>
                  <AppText variant="caption">
                    {period.start.toLocaleDateString(undefined, {
                      month: "numeric",
                      day: "numeric",
                    })}
                  </AppText>
                </View>
              ))}
            </View>
            <ExplainerCard
              description="Each bar counts completed working sets. It does not include warm-ups and it does not judge whether a week was good or bad."
              symbol="i"
              title="How to read this chart"
              tone="neutral"
            />
          </Card>
        </>
      ) : null}

      {canSeeBalance ? (
        <>
          <SectionHeader
            description="Coverage compares this week’s stimulus with the target for your selected training-days schedule."
            eyebrow="This week"
            title="Muscle target coverage"
            detail={`${trainingDays}-day target`}
          />
          <Card style={styles.balanceCard}>
            <View style={styles.balanceSummary}>
              <View style={styles.balanceMetric}>
                <AppText variant="title" color={colors.accent}>
                  {coverageSummary.onTarget}
                </AppText>
                <AppText variant="caption">ON TARGET</AppText>
              </View>
              <View style={styles.balanceMetric}>
                <AppText variant="title" color={colors.amber}>
                  {coverageSummary.under}
                </AppText>
                <AppText variant="caption">STILL BUILDING</AppText>
              </View>
              <View style={styles.balanceMetric}>
                <AppText variant="title" color={colors.blue}>
                  {coverageSummary.over}
                </AppText>
                <AppText variant="caption">ABOVE TARGET</AppText>
              </View>
            </View>
            <AppText color={colors.mutedStrong}>
              On target means 80–110% of the weekly range. Above target is not
              automatically better or worse; it simply shows where more stimulus
              was logged.
            </AppText>
            <View style={styles.coverageColumns}>
              <View style={styles.coverageColumn}>
                <AppText variant="caption">LOWEST COVERAGE</AppText>
                {coverageSummary.lowest.map((muscle) => (
                  <CoverageRow key={muscle.muscleId} muscle={muscle} />
                ))}
              </View>
              <View style={styles.coverageColumn}>
                <AppText variant="caption">HIGHEST COVERAGE</AppText>
                {coverageSummary.highest.map((muscle) => (
                  <CoverageRow key={muscle.muscleId} muscle={muscle} />
                ))}
              </View>
            </View>
            <Button
              label="See all 22 muscle regions"
              onPress={() => router.push("/(tabs)/muscles")}
              variant="secondary"
            />
          </Card>
        </>
      ) : null}

      {canCompareWeeks ? (
        <>
          <SectionHeader
            description="The six regions with the most stimulus in either week, compared at the same point in time."
            eyebrow="Regional change"
            title="This week vs last week"
          />
          <Card style={styles.analysisCard}>
            {muscleComparison.length === 0 ? (
              <View style={styles.emptyChart}>
                <AppText variant="heading">No comparable stimulus yet</AppText>
                <AppText color={colors.mutedStrong}>
                  Complete a workout and the regional comparison will appear
                  here automatically.
                </AppText>
              </View>
            ) : (
              muscleComparison.map((item) => (
                <View key={item.muscleId} style={styles.comparisonRow}>
                  <View style={styles.comparisonCopy}>
                    <AppText variant="label">
                      {getMuscleName(item.muscleId)}
                    </AppText>
                    <AppText variant="caption" color={colors.muted}>
                      {formatNumber(item.currentEct, 1)} now ·{" "}
                      {formatNumber(item.previousEct, 1)} before
                    </AppText>
                  </View>
                  <AppText variant="label" color={colors.blue}>
                    {item.deltaEct >= 0 ? "+" : ""}
                    {formatNumber(item.deltaEct, 1)} ECT
                  </AppText>
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}

      <SectionHeader
        description="Your highest recorded working-set load for each exercise. This is not an estimated one-rep max."
        eyebrow="Recorded load"
        title="Personal records"
      />
      {records.length === 0 ? (
        <Card style={styles.emptyChart}>
          <AppText variant="heading">No weighted sets yet</AppText>
          <AppText color={colors.mutedStrong}>
            Add a weight to completed working sets and your recorded-load highs
            will appear here.
          </AppText>
        </Card>
      ) : (
        records.map((record) => (
          <Card key={record.exerciseId} style={styles.record}>
            <View style={styles.recordCopy}>
              <AppText variant="label">
                {exercisesById.get(record.exerciseId)?.name ??
                  record.exerciseId}
              </AppText>
              <AppText variant="caption">
                Recorded {new Date(record.date).toLocaleDateString()}
              </AppText>
            </View>
            <AppText variant="heading" color={colors.gold}>
              {displayWeight(record.maxWeightKg, units)} {units}
            </AppText>
          </Card>
        ))
      )}

      <ExplainerCard
        description="Working sets exclude warm-ups. Load volume is weight × reps when both were recorded. Stimulus score (ECT) uses only the versioned exercise coefficients; weight and reps never change it."
        eyebrow="Transparency"
        symbol="i"
        title="What these numbers mean"
        tone="neutral"
      >
        <Button
          label="Read the full scoring guide"
          onPress={() => router.push("/guide")}
          variant="ghost"
        />
      </ExplainerCard>
    </Screen>
  );
}

function CoverageRow({
  muscle,
}: {
  muscle: ReturnType<typeof calculateCurrentWeekCoverage>[number];
}) {
  const percentage = formatNumber(muscle.completionRatio * 100);
  return (
    <View style={styles.coverageRow}>
      <View style={styles.coverageLabel}>
        <AppText variant="caption">{getMuscleName(muscle.muscleId)}</AppText>
        <AppText variant="caption" color={statusColors[muscle.status]}>
          {percentage}%
        </AppText>
      </View>
      <ProgressBar
        color={statusColors[muscle.status]}
        height={7}
        progress={muscle.displayRatio / 1.5}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  previewGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  previewCard: { flex: 1, minWidth: 220, gap: 7 },
  guideButton: { marginTop: 10 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  actionButton: { flex: 1, minWidth: 190 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metric: { flex: 1, minWidth: 180, gap: 5 },
  calendarButton: { marginTop: 10 },
  comparisonGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  comparisonColumn: { flex: 1, minWidth: 310, gap: 8 },
  analysisCard: { gap: 10 },
  analysisHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 2,
  },
  comparisonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  comparisonCopy: { flex: 1, gap: 3 },
  deltaPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#31558A",
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  windowOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  chartCard: { minHeight: 300, gap: 18 },
  chartSummary: {
    flexDirection: "row",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 12,
  },
  chart: {
    minHeight: 180,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    gap: 5,
  },
  barColumn: {
    flex: 1,
    height: 170,
    minWidth: 14,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },
  barTrack: {
    flex: 1,
    width: "72%",
    borderRadius: 8,
    backgroundColor: colors.surfaceRaised,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  bar: {
    width: "100%",
    borderRadius: 8,
    backgroundColor: colors.accentStrong,
  },
  currentBar: { backgroundColor: colors.gold },
  emptyChart: { gap: 7 },
  balanceCard: { gap: 18 },
  balanceSummary: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  balanceMetric: {
    flex: 1,
    minWidth: 135,
    gap: 3,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  coverageColumns: { flexDirection: "row", flexWrap: "wrap", gap: 18 },
  coverageColumn: { flex: 1, minWidth: 230, gap: 10 },
  coverageRow: { gap: 6 },
  coverageLabel: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  record: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },
  recordCopy: { flex: 1, gap: 3 },
});
