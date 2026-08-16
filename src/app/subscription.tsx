import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { PageHeader } from "@/components/page-header";
import { PremiumBadge } from "@/components/access-gates";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { isAdmin } from "@/features/access/access-control";
import { useAuth } from "@/services/auth/auth-provider";
import { useAppStore } from "@/state/app-store";

type ComparisonRow = {
  label: string;
  free: string;
  premium: string;
};

const notAvailableYet = [
  "AI recommendations",
  "Google Play checkout and recurring billing",
] as const;

function PlanCell({
  children,
  premium = false,
}: {
  children: string;
  premium?: boolean;
}) {
  return (
    <View style={styles.planCell}>
      <AppText color={premium ? colors.accent : colors.ink}>{children}</AppText>
    </View>
  );
}

export default function SubscriptionScreen() {
  const { width } = useWindowDimensions();
  const { access, refreshAccount } = useAuth();
  const exerciseAccessCatalog = useAppStore(
    (state) => state.exerciseAccessCatalog,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const premium = access.plan.code === "premium";
  const admin = isAdmin(access);
  const compactComparison = width < 720;
  const exerciseCounts = useMemo(() => {
    const active = Object.values(exerciseAccessCatalog).filter(
      (exercise) => exercise.isActive,
    );
    return {
      total: active.length,
      free: active.filter((exercise) => exercise.accessTier === "free").length,
      premiumOnly: active.filter(
        (exercise) => exercise.accessTier === "premium",
      ).length,
    };
  }, [exerciseAccessCatalog]);
  const comparisonRows = useMemo<ComparisonRow[]>(
    () => [
      {
        label: "Active exercise library",
        free: `${exerciseCounts.free} admin-selected exercises`,
        premium: `${exerciseCounts.total} active exercises (${exerciseCounts.premiumOnly} extra)`,
      },
      {
        label: "Workout logging",
        free: "Sets, reps, weight, warm-ups, and notes",
        premium: "Sets, reps, weight, warm-ups, and notes",
      },
      {
        label: "Muscle stimulus dashboard",
        free: "Current week",
        premium: "Current week",
      },
      {
        label: "Workout calendar",
        free: "Current week only",
        premium: "Complete saved history with editing",
      },
      {
        label: "Progress tracking",
        free: "Current-week totals",
        premium: "Recorded-load PRs and full-history totals",
      },
      {
        label: "Comparisons",
        free: "Not included",
        premium: "Week-to-date and month-to-date, like for like",
      },
      {
        label: "Long-term trends",
        free: "Not included",
        premium: "4, 8, and 12-week working-set views",
      },
      {
        label: "Stimulus distribution",
        free: "Weekly muscle screen",
        premium: "Target coverage and regional comparison",
      },
      {
        label: "Training programs",
        free: "1 saved and active program",
        premium: "Multiple saved and active programs",
      },
      {
        label: "Data export",
        free: "Not included",
        premium: "Complete JSON and workout-set CSV",
      },
    ],
    [exerciseCounts],
  );

  const refresh = async () => {
    setRefreshing(true);
    setError("");
    try {
      await refreshAccount();
    } catch (refreshError: unknown) {
      setError(
        refreshError instanceof Error
          ? refreshError.message
          : "Could not refresh your plan.",
      );
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <Screen testID="subscription-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Back
        </AppText>
      </Pressable>

      <PageHeader
        badge={premium ? "Premium active" : "Current plan · Free"}
        description="A transparent comparison of features that are implemented and protected by the plan assigned to your account."
        eyebrow="Plan & access"
        title={
          premium ? "Your full experience is active." : "Choose with clarity."
        }
      />

      <Card style={styles.currentPlan}>
        <View style={styles.planTop}>
          <View style={styles.planCopy}>
            <AppText variant="caption">CURRENT ACCOUNT PLAN</AppText>
            <AppText variant="display">{access.plan.name}</AppText>
          </View>
          {premium ? <PremiumBadge label="ACTIVE" /> : null}
        </View>
        <AppText color={colors.mutedStrong}>{access.plan.description}</AppText>
        {admin ? (
          <View style={styles.adminNote}>
            <AppText variant="label" color={colors.amber}>
              ADMIN OVERRIDE
            </AppText>
            <AppText variant="caption" color={colors.muted}>
              Admin accounts can verify every gated screen regardless of their
              assigned testing plan.
            </AppText>
          </View>
        ) : null}
      </Card>

      <View style={styles.sectionHeading}>
        <View style={styles.planCopy}>
          <AppText variant="caption" color={colors.accent}>
            AVAILABLE TODAY
          </AppText>
          <AppText variant="title">Free vs Premium</AppText>
        </View>
        <AppText variant="caption" color={colors.muted}>
          Live exercise counts
        </AppText>
      </View>

      <Card style={styles.comparisonCard}>
        {!compactComparison ? (
          <View style={styles.tableHeader}>
            <View style={styles.featureCell} />
            <View style={styles.planCell}>
              <AppText variant="label">FREE</AppText>
            </View>
            <View style={styles.planCell}>
              <PremiumBadge />
            </View>
          </View>
        ) : null}
        {comparisonRows.map((row) => (
          <View
            key={row.label}
            style={compactComparison ? styles.compactRow : styles.tableRow}
          >
            <View
              style={
                compactComparison
                  ? styles.compactFeatureCell
                  : styles.featureCell
              }
            >
              <AppText variant="label" color={colors.accent}>
                {row.label}
              </AppText>
            </View>
            {compactComparison ? (
              <View style={styles.compactPlans}>
                <View style={styles.compactPlan}>
                  <AppText variant="caption">FREE</AppText>
                  <AppText>{row.free}</AppText>
                </View>
                <View style={[styles.compactPlan, styles.compactPremiumPlan]}>
                  <AppText variant="caption" color={colors.amber}>
                    PREMIUM
                  </AppText>
                  <AppText color={colors.accent}>{row.premium}</AppText>
                </View>
              </View>
            ) : (
              <>
                <PlanCell>{row.free}</PlanCell>
                <PlanCell premium>{row.premium}</PlanCell>
              </>
            )}
          </View>
        ))}
      </Card>

      <ExplainerCard
        description="Weekly and monthly comparisons use the same elapsed amount of time. Trend charts count completed working sets and describe logged training; they never claim to predict growth, recovery, readiness, or injury."
        eyebrow="Calculated, not marketed"
        symbol="✓"
        title="Every Progress feature uses real workout data"
      />

      <Card style={styles.roadmapCard}>
        <AppText variant="label" color={colors.amber}>
          NOT AVAILABLE YET
        </AppText>
        <AppText color={colors.muted}>
          These items stay off the active plan comparison until they are fully
          built and tested:
        </AppText>
        <View style={styles.roadmapList}>
          {notAvailableYet.map((feature) => (
            <View key={feature} style={styles.roadmapRow}>
              <AppText color={colors.muted}>○</AppText>
              <AppText style={styles.roadmapCopy}>{feature}</AppText>
            </View>
          ))}
        </View>
      </Card>

      {premium || admin ? (
        <Button
          label="Open Premium progress"
          onPress={() => router.push("/(tabs)/progress")}
        />
      ) : (
        <Card style={styles.billingCard}>
          <AppText variant="label" color={colors.amber}>
            CHECKOUT IS NOT CONNECTED
          </AppText>
          <AppText color={colors.muted}>
            An admin can assign Premium for testing. The app does not present a
            fake purchase button or claim that billing is active.
          </AppText>
        </Card>
      )}

      <Button
        disabled={refreshing}
        label={refreshing ? "Refreshing…" : "Refresh my access"}
        onPress={() => void refresh()}
        variant="secondary"
      />
      {admin ? (
        <Button
          label="Open Admin Panel"
          onPress={() => router.push("/admin")}
        />
      ) : null}
      {error ? (
        <AppText variant="caption" color={colors.red}>
          {error}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  currentPlan: {
    gap: 12,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  planTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  planCopy: { flex: 1, gap: 3 },
  adminNote: {
    gap: 4,
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.amberSoft,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
    marginTop: 28,
    marginBottom: 12,
  },
  comparisonCard: { gap: 0, padding: 0, overflow: "hidden" },
  tableHeader: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 58,
    paddingHorizontal: 15,
    backgroundColor: colors.surfaceRaised,
  },
  tableRow: {
    flexDirection: "row",
    alignItems: "stretch",
    minHeight: 82,
    paddingHorizontal: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  compactRow: {
    gap: 10,
    padding: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  compactFeatureCell: { gap: 3 },
  compactPlans: { gap: 8 },
  compactPlan: {
    gap: 3,
    borderRadius: 12,
    padding: 11,
    backgroundColor: colors.surfaceRaised,
  },
  compactPremiumPlan: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  featureCell: {
    flex: 0.9,
    minWidth: 110,
    justifyContent: "center",
    padding: 9,
  },
  planCell: { flex: 1, minWidth: 125, justifyContent: "center", padding: 9 },
  roadmapCard: {
    gap: 10,
    marginTop: 12,
    backgroundColor: "#211B13",
    borderColor: "#4D3C22",
  },
  roadmapList: { gap: 8 },
  roadmapRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  roadmapCopy: { flex: 1 },
  billingCard: { gap: 8, backgroundColor: "#2A2115", borderColor: "#5F4926" },
});
