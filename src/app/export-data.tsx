import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { PageHeader } from "@/components/page-header";
import { UpgradePrompt } from "@/components/access-gates";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { canUseFeature } from "@/features/access/access-control";
import {
  buildUserDataExport,
  exportFileName,
  saveTextExport,
  workoutsToCsv,
} from "@/features/export/data-export";
import { useAuth } from "@/services/auth/auth-provider";
import {
  loadPrograms,
  type WorkoutProgram,
} from "@/services/supabase/programs";
import { useAppStore } from "@/state/app-store";

export default function ExportDataScreen() {
  const { access, account, user } = useAuth();
  const profile = useAppStore((state) => state.profile);
  const history = useAppStore((state) => state.history);
  const currentWorkout = useAppStore((state) => state.currentWorkout);
  const favoriteExerciseIds = useAppStore((state) => state.favoriteExerciseIds);
  const [programs, setPrograms] = useState<WorkoutProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"json" | "csv" | "">("");
  const [error, setError] = useState("");
  const allowed = canUseFeature(access, "data_export");

  const load = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setPrograms(await loadPrograms());
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Your programs could not be included in the export.",
      );
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function download(format: "json" | "csv") {
    if (!allowed || busy || loading) return;
    setBusy(format);
    setError("");
    try {
      const snapshot = buildUserDataExport({
        account: {
          username: account?.username ?? "athlete",
          email: user?.email ?? "",
        },
        profile,
        plan: access.plan,
        favoriteExerciseIds,
        programs,
        completedWorkouts: history,
        draftWorkout: currentWorkout,
      });
      if (format === "json") {
        await saveTextExport(
          exportFileName("json"),
          JSON.stringify(snapshot, null, 2),
          "application/json",
        );
      } else {
        await saveTextExport(
          exportFileName("csv"),
          workoutsToCsv(history),
          "text/csv",
        );
      }
    } catch (exportError: unknown) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : "The export could not be created.",
      );
    } finally {
      setBusy("");
    }
  }

  return (
    <Screen testID="export-data-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Back
        </AppText>
      </Pressable>

      <PageHeader
        badge={access.plan.name}
        description="Create a private copy on your own device. The app never uploads an export file to another service."
        eyebrow="Your data"
        title="Take your training history with you."
      />

      <ExplainerCard
        description="JSON is best for a complete backup. CSV is best when you want to open completed workout sets in a spreadsheet."
        symbol="i"
        title="Choose the format that fits your goal"
        tone="neutral"
      />

      {!allowed ? (
        <UpgradePrompt
          title="Data export is a Premium feature"
          description="Premium can export the complete account snapshot as JSON and completed workout sets as CSV."
        />
      ) : (
        <>
          <Card style={styles.summaryCard}>
            <View style={styles.summaryGrid}>
              <Summary label="WORKOUTS" value={history.length} />
              <Summary label="PROGRAMS" value={programs.length} />
              <Summary label="FAVORITES" value={favoriteExerciseIds.length} />
            </View>
            <AppText variant="caption" color={colors.muted}>
              JSON includes account settings, plan metadata, favorites,
              programs, completed workouts, and a non-empty draft. CSV contains
              one row per logged set and always stores weight in kilograms.
            </AppText>
          </Card>

          <Card style={styles.exportCard}>
            <View style={styles.copy}>
              <AppText variant="heading">Complete JSON snapshot</AppText>
              <AppText color={colors.mutedStrong}>
                Best for backups, migration, or developer use.
              </AppText>
            </View>
            <Button
              disabled={loading || Boolean(busy) || Boolean(error)}
              label={busy === "json" ? "Creating JSON…" : "Download JSON"}
              onPress={() => void download("json")}
            />
          </Card>

          <Card style={styles.exportCard}>
            <View style={styles.copy}>
              <AppText variant="heading">Workout sets CSV</AppText>
              <AppText color={colors.mutedStrong}>
                Opens in spreadsheet apps and contains completed workout data.
              </AppText>
            </View>
            <Button
              disabled={loading || Boolean(busy) || Boolean(error)}
              label={busy === "csv" ? "Creating CSV…" : "Download CSV"}
              onPress={() => void download("csv")}
              variant="secondary"
            />
          </Card>
        </>
      )}

      {error ? (
        <Card style={styles.errorCard}>
          <AppText variant="label" color={colors.red}>
            EXPORT NOT READY
          </AppText>
          <AppText>{error}</AppText>
          <Button
            label="Try again"
            onPress={() => void load()}
            variant="secondary"
          />
        </Card>
      ) : null}
    </Screen>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.summary}>
      <AppText variant="display">{value}</AppText>
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: { gap: 14, marginTop: 12 },
  summaryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  summary: {
    flex: 1,
    minWidth: 110,
    gap: 3,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  exportCard: { gap: 14, marginTop: 12 },
  copy: { gap: 5 },
  errorCard: {
    gap: 9,
    marginTop: 12,
    backgroundColor: colors.redSoft,
    borderColor: "#663031",
  },
});
