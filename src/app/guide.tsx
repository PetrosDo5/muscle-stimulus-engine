import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { StatusPill } from "@/components/status-pill";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { stimulusModel } from "@/domain/model/registry";

const steps = [
  {
    number: "01",
    title: "Log completed working sets",
    body: "Warm-up sets stay in your workout record, but they do not add stimulus. Weight and reps are progress data and do not change the stimulus calculation.",
  },
  {
    number: "02",
    title: "Each exercise distributes stimulus",
    body: "Every working set uses the reviewed coefficients of that exercise. A compound movement can contribute to several muscle regions at different strengths.",
  },
  {
    number: "03",
    title: "Your week is compared with a target",
    body: "The target changes with your selected training-days schedule. The percentage shows logged stimulus coverage—not muscle growth or recovery.",
  },
] as const;

const statuses = [
  {
    label: "Not started",
    range: "Below 20%",
    color: colors.red,
    progress: 0.12,
    body: "Very little stimulus has been logged for this region this week.",
  },
  {
    label: "Building",
    range: "20–79%",
    color: colors.amber,
    progress: 0.55,
    body: "You are moving toward the weekly target.",
  },
  {
    label: "On target",
    range: "80–110%",
    color: colors.accent,
    progress: 0.92,
    body: "Logged stimulus is inside the model’s target range.",
  },
  {
    label: "Above target",
    range: "Above 110%",
    color: colors.blue,
    progress: 1,
    body: "More than the target was logged. This is context, not automatically good or bad.",
  },
] as const;

export default function GuideScreen() {
  return (
    <Screen>
      <PageHeader
        badge={`Model ${stimulusModel.model_version}`}
        description="A plain-language guide to the scores, colors, charts, and comparisons used throughout Muscle Stimulus."
        eyebrow="How it works"
        title="Understand every number you see."
      />

      <ExplainerCard
        description="ECT is the app’s internal stimulus unit. Think of it as a transparent bookkeeping score that lets the same exercise contribute differently to each muscle region."
        eyebrow="The simple version"
        symbol="M"
        title="Stimulus score (ECT)"
      />

      <SectionHeader
        description="The calculation follows the same three steps for every workout."
        eyebrow="Calculation"
        title="From a set to your weekly map"
      />
      <View style={styles.steps}>
        {steps.map((step) => (
          <Card key={step.number} style={styles.stepCard}>
            <View style={styles.stepNumber}>
              <AppText variant="label" color={colors.accent}>
                {step.number}
              </AppText>
            </View>
            <View style={styles.stepCopy}>
              <AppText variant="heading">{step.title}</AppText>
              <AppText color={colors.mutedStrong}>{step.body}</AppText>
            </View>
          </Card>
        ))}
      </View>

      <Card style={styles.exampleCard}>
        <AppText variant="caption" color={colors.gold}>
          EXAMPLE · BARBELL BENCH PRESS
        </AppText>
        <AppText variant="heading">Three sets, several contributions</AppText>
        <AppText color={colors.mutedStrong}>
          One working set scores 10 ECT for Mid Chest, 5 for Triceps, 4 for
          Front Delts, and smaller amounts for Upper and Lower Chest. Three sets
          multiply each coefficient by three. Nothing is guessed from the weight
          on the bar.
        </AppText>
      </Card>

      <SectionHeader
        description="Colors help you scan the week quickly. They are not medical or recovery advice."
        eyebrow="Weekly status"
        title="How to read the muscle map"
      />
      <View style={styles.statusGrid}>
        {statuses.map((status) => (
          <Card key={status.label} style={styles.statusCard}>
            <View style={styles.statusHeading}>
              <StatusPill color={status.color} label={status.label} />
              <AppText variant="caption">{status.range}</AppText>
            </View>
            <ProgressBar
              color={status.color}
              height={7}
              progress={status.progress}
            />
            <AppText variant="caption" color={colors.mutedStrong}>
              {status.body}
            </AppText>
          </Card>
        ))}
      </View>

      <SectionHeader eyebrow="Progress" title="What the charts can tell you" />
      <Card style={styles.truthCard}>
        <View style={styles.truthRow}>
          <AppText variant="label" color={colors.accent}>
            THEY CAN
          </AppText>
          <AppText color={colors.inkSoft}>
            Show consistency, completed working sets, recorded load, weekly
            coverage, and like-for-like changes over time.
          </AppText>
        </View>
        <View style={styles.divider} />
        <View style={styles.truthRow}>
          <AppText variant="label" color={colors.amber}>
            THEY CANNOT
          </AppText>
          <AppText color={colors.inkSoft}>
            Prove muscle growth, judge workout quality, or predict recovery,
            readiness, pain, or injury risk.
          </AppText>
        </View>
      </Card>

      <Button
        label="Back to the app"
        onPress={() => router.back()}
        style={styles.backButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: { gap: 10 },
  stepCard: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  stepNumber: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.accentSoft,
  },
  stepCopy: { flex: 1, gap: 6 },
  exampleCard: {
    marginTop: 12,
    gap: 8,
    backgroundColor: colors.goldSoft,
    borderColor: "#5B4A25",
  },
  statusGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statusCard: { flex: 1, minWidth: 260, gap: 12 },
  statusHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  truthCard: { gap: 15 },
  truthRow: { gap: 7 },
  divider: { height: 1, backgroundColor: colors.border },
  backButton: { marginTop: 24 },
});
