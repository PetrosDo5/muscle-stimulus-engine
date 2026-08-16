import { useState } from "react";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ExplainerCard } from "@/components/explainer-card";
import { OptionChip } from "@/components/option-chip";
import { PageHeader } from "@/components/page-header";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { StatusPill } from "@/components/status-pill";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { stimulusModel } from "@/domain/model/registry";
import type { TrainingDays } from "@/domain/model/types";
import { isAdmin } from "@/features/access/access-control";
import { useAuth } from "@/services/auth/auth-provider";
import { useAppStore } from "@/state/app-store";

export default function SettingsScreen() {
  const { access, account, signOut, syncError, user } = useAuth();
  const profile = useAppStore((state) => state.profile);
  const updateProfile = useAppStore((state) => state.updateProfile);
  const discardWorkout = useAppStore((state) => state.discardWorkout);
  const cloudStatus = useAppStore((state) => state.cloudStatus);
  const cloudError = useAppStore((state) => state.cloudError);
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  async function logOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      await signOut();
    } catch (error: unknown) {
      setSignOutError(
        error instanceof Error ? error.message : "Could not log out.",
      );
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <Screen testID="settings-screen">
      <PageHeader
        badge={access.plan.name}
        description="Personalize targets, units, account access, and data controls without changing the underlying exercise coefficients."
        eyebrow="Settings"
        title="Your training, your preferences."
      />

      <ExplainerCard
        description="New to the scores and colors? The guide explains working sets, stimulus score (ECT), weekly targets, and every Progress chart in plain language."
        symbol="?"
        title="Need help understanding the app?"
        tone="blue"
      >
        <Button
          label="Open the how-it-works guide"
          onPress={() => router.push("/guide")}
          variant="secondary"
        />
      </ExplainerCard>

      <SectionHeader
        description="This selects the weekly target tier used by the muscle map."
        eyebrow="Personalization"
        title="Training days per week"
      />
      <Card style={styles.card}>
        <View style={styles.options}>
          {([1, 2, 3, 4, 5, 6] as TrainingDays[]).map((day) => (
            <OptionChip
              key={day}
              label={`${day}`}
              selected={profile.trainingDays === day}
              onPress={() => updateProfile({ trainingDays: day })}
            />
          ))}
        </View>
        <AppText color={colors.mutedStrong}>
          You selected {profile.trainingDays} training{" "}
          {profile.trainingDays === 1 ? "day" : "days"}. This changes weekly
          targets—not the score of an individual exercise.
        </AppText>
      </Card>

      <SectionHeader
        description="Choose how weight appears when you log and review workouts."
        title="Weight units"
      />
      <Card style={styles.card}>
        <View style={styles.options}>
          <OptionChip
            label="Kilograms"
            selected={profile.units === "kg"}
            onPress={() => updateProfile({ units: "kg" })}
          />
          <OptionChip
            label="Pounds"
            selected={profile.units === "lb"}
            onPress={() => updateProfile({ units: "lb" })}
          />
        </View>
        <AppText variant="caption" color={colors.muted}>
          Your data is stored consistently and converted automatically for
          display and input.
        </AppText>
      </Card>

      <SectionHeader
        description="A focused interface designed for high contrast in the gym."
        title="Appearance"
      />
      <Card style={styles.settingRow}>
        <View>
          <AppText variant="label">Dark mode</AppText>
          <AppText variant="caption">Premium dark theme</AppText>
        </View>
        <StatusPill color={colors.accent} compact label="Active" />
      </Card>

      <SectionHeader
        description="Your account keeps workouts and preferences private and available across devices."
        eyebrow="Private by default"
        title="Account & cloud sync"
      />
      <Card style={styles.card}>
        <View style={styles.settingRowInner}>
          <View style={styles.settingCopy}>
            <AppText variant="label">@{account?.username ?? "athlete"}</AppText>
            <AppText variant="caption">
              {user?.email ?? "Authenticated account"}
            </AppText>
          </View>
          <StatusPill
            color={
              cloudStatus === "error" || syncError
                ? colors.red
                : cloudStatus === "syncing"
                  ? colors.amber
                  : colors.accent
            }
            compact
            label={
              cloudStatus === "error" || syncError
                ? "Needs attention"
                : cloudStatus === "syncing"
                  ? "Syncing"
                  : "Private & synced"
            }
          />
        </View>
        <AppText variant="caption">
          {cloudStatus === "syncing"
            ? "Syncing your changes…"
            : cloudStatus === "error" || syncError
              ? cloudError || syncError
              : "Workouts, favorites, and settings are synced privately."}
        </AppText>
        <Button
          disabled={signingOut}
          label={signingOut ? "Logging out…" : "Log out"}
          onPress={() => void logOut()}
          variant="danger"
        />
        {signOutError ? (
          <AppText variant="caption" color={colors.red}>
            {signOutError}
          </AppText>
        ) : null}
      </Card>

      <SectionHeader
        description="Everything your account can currently access, in one place."
        title="Plan & features"
      />
      <Card style={styles.card}>
        <View style={styles.settingRowInner}>
          <View style={styles.settingCopy}>
            <AppText variant="label">{access.plan.name} plan</AppText>
            <AppText variant="caption">{access.plan.description}</AppText>
          </View>
          <View style={styles.modelPill}>
            <AppText variant="caption" color={colors.accent}>
              {access.plan.code.toUpperCase()}
            </AppText>
          </View>
        </View>
        <Button
          label="Training programs"
          onPress={() => router.push("/programs")}
          variant="secondary"
        />
        <Button
          label="Export my data"
          onPress={() => router.push("/export-data")}
          variant="secondary"
        />
        <Button
          label={
            access.plan.code === "premium" ? "Manage plan" : "View Premium"
          }
          onPress={() => router.push("/subscription")}
          variant="secondary"
        />
        {isAdmin(access) ? (
          <Button
            label="Open Admin Panel"
            onPress={() => router.push("/admin")}
          />
        ) : null}
      </Card>

      <SectionHeader
        description="The calculation model stays versioned so old workouts remain explainable after future updates."
        eyebrow="Transparency"
        title="Stimulus model"
      />
      <Card style={styles.card}>
        <View style={styles.settingRowInner}>
          <View style={styles.settingCopy}>
            <AppText variant="label">
              Muscle Stimulus Engine {stimulusModel.model_version}
            </AppText>
            <AppText variant="caption">
              {stimulusModel.exercises.length} exercises ·{" "}
              {stimulusModel.muscles.length} muscle regions
            </AppText>
          </View>
          <View style={styles.modelPill}>
            <AppText variant="caption" color={colors.accent}>
              ACTIVE
            </AppText>
          </View>
        </View>
        <AppText color={colors.muted}>
          Every completed workout remembers the model version used for its
          calculation. Exercise coefficients are never changed by your personal
          settings.
        </AppText>
        <Button
          label="Understand stimulus scoring"
          onPress={() => router.push("/guide")}
          variant="ghost"
        />
      </Card>

      <SectionHeader
        description="This only clears the unfinished draft. Saved history is not affected."
        title="Current workout draft"
      />
      <Card style={styles.card}>
        <AppText color={colors.mutedStrong}>
          Use this if you want to start the current workout again from an empty
          draft.
        </AppText>
        <Button
          label="Discard current workout draft"
          onPress={discardWorkout}
          variant="danger"
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  settingRowInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingCopy: { flex: 1, gap: 3 },
  modelPill: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: colors.accentSoft,
  },
});
