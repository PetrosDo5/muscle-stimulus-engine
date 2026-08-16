import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { OptionChip } from "@/components/option-chip";
import { PageHeader } from "@/components/page-header";
import { PremiumBadge, UpgradePrompt } from "@/components/access-gates";
import { Screen } from "@/components/screen";
import { SectionHeader } from "@/components/section-header";
import { StatusPill } from "@/components/status-pill";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import type { TrainingDays } from "@/domain/model/types";
import {
  canUseExercise,
  getFeatureLimit,
  isAdmin,
} from "@/features/access/access-control";
import { buildStarterProgram } from "@/features/programs/starter-programs";
import { useAuth } from "@/services/auth/auth-provider";
import {
  createProgram,
  createStarterProgram,
  loadPrograms,
  type WorkoutProgram,
} from "@/services/supabase/programs";
import { useAppStore } from "@/state/app-store";

export default function ProgramsScreen() {
  const { access } = useAuth();
  const [programs, setPrograms] = useState<WorkoutProgram[]>([]);
  const [name, setName] = useState("");
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const profileTrainingDays = useAppStore(
    (state) => state.profile.trainingDays,
  );
  const exerciseAccessCatalog = useAppStore(
    (state) => state.exerciseAccessCatalog,
  );
  const [starterDays, setStarterDays] =
    useState<TrainingDays>(profileTrainingDays);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const programLimit = getFeatureLimit(access, "max_programs");
  const canCreate =
    isAdmin(access) || programLimit === null || programs.length < programLimit;
  const starterTemplate = useMemo(
    () =>
      buildStarterProgram(starterDays, (exerciseId) =>
        canUseExercise(access, exerciseAccessCatalog, exerciseId),
      ),
    [access, exerciseAccessCatalog, starterDays],
  );
  const starterReady = starterTemplate.days.every(
    (day) => day.exercises.length >= 4,
  );

  const refresh = useCallback(async () => {
    setError("");
    try {
      setPrograms(await loadPrograms());
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Training programs could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void refresh();
    }, [refresh]),
  );

  async function addProgram() {
    if (!canCreate || name.trim().length === 0 || busy) return;
    setBusy(true);
    setError("");
    try {
      const id = await createProgram({ name, daysPerWeek, isActive: true });
      setName("");
      router.push({ pathname: "/programs/[id]", params: { id } });
    } catch (createError: unknown) {
      setError(
        createError instanceof Error
          ? createError.message
          : "The training program could not be created.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addStarterProgram() {
    if (!canCreate || !starterReady || busy) return;
    setBusy(true);
    setError("");
    try {
      const id = await createStarterProgram({
        name: starterTemplate.name,
        isActive: !programs.some((program) => program.isActive),
        days: starterTemplate.days.map((day) => ({
          name: day.name,
          exercises: day.exercises,
        })),
      });
      router.push({ pathname: "/programs/[id]", params: { id } });
    } catch (createError: unknown) {
      setError(
        createError instanceof Error
          ? createError.message
          : "The starter program could not be created.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled" testID="programs-screen">
      <Pressable hitSlop={12} onPress={() => router.back()}>
        <AppText variant="label" color={colors.muted}>
          ← Back
        </AppText>
      </Pressable>

      <PageHeader
        badge={access.plan.name}
        description="Build reusable training days, choose exercises, prescribe sets, and keep notes. Programs guide future workouts and never change completed history."
        eyebrow="Training programs"
        title="Plan the work before the workout."
      />

      {error ? (
        <Card style={styles.errorCard}>
          <AppText variant="label" color={colors.red}>
            SOMETHING WENT WRONG
          </AppText>
          <AppText>{error}</AppText>
          <Button
            label="Try again"
            onPress={() => void refresh()}
            variant="secondary"
          />
        </Card>
      ) : null}

      {canCreate ? (
        <>
          <Card style={styles.starterCard}>
            <View style={styles.rowTop}>
              <View style={styles.copy}>
                <AppText variant="caption" color={colors.accent}>
                  RECOMMENDED START
                </AppText>
                <AppText variant="title">Create my starter program</AppText>
                <AppText color={colors.mutedStrong}>
                  A practical plan built from common exercises. Its structure
                  changes with your weekly frequency—not just the title.
                </AppText>
              </View>
              {access.plan.code === "premium" ? <PremiumBadge /> : null}
            </View>

            <View style={styles.field}>
              <AppText variant="caption">DAYS YOU TRAIN EACH WEEK</AppText>
              <View style={styles.chips}>
                {([1, 2, 3, 4, 5, 6] as TrainingDays[]).map((days) => (
                  <OptionChip
                    key={days}
                    label={`${days}`}
                    onPress={() => setStarterDays(days)}
                    selected={starterDays === days}
                  />
                ))}
              </View>
            </View>

            <View style={styles.templateSummary}>
              <AppText variant="heading">{starterTemplate.name}</AppText>
              <AppText color={colors.mutedStrong}>
                {starterTemplate.description}
              </AppText>
              <View style={styles.dayPreviewList}>
                {starterTemplate.days.map((day, index) => (
                  <View key={`${day.name}-${index}`} style={styles.dayPreview}>
                    <View style={styles.dayNumber}>
                      <AppText variant="caption" color={colors.accentInk}>
                        {index + 1}
                      </AppText>
                    </View>
                    <View style={styles.copy}>
                      <AppText variant="label">{day.name}</AppText>
                      <AppText variant="caption" color={colors.muted}>
                        {day.exercises.length} simple exercises · {day.focus}
                      </AppText>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {!starterReady ? (
              <View style={styles.accessNotice}>
                <AppText variant="caption" color={colors.amber}>
                  This account does not currently have enough active exercises
                  to build a balanced starter plan.
                </AppText>
              </View>
            ) : null}

            <Button
              disabled={busy || !starterReady}
              label={busy ? "Creating starter program…" : "Create this program"}
              onPress={() => void addStarterProgram()}
              testID="create-starter-program"
            />
            <AppText variant="caption" color={colors.muted}>
              You will review and edit every day before using it. Exercises are
              never added to a workout without your confirmation.
            </AppText>
          </Card>

          <Card style={styles.createCard}>
            <View style={styles.rowTop}>
              <View style={styles.copy}>
                <AppText variant="heading">Build a custom program</AppText>
                <AppText variant="caption" color={colors.muted}>
                  {programLimit === null || isAdmin(access)
                    ? "Start with empty days and choose everything yourself."
                    : `${programs.length} of ${programLimit} program used.`}
                </AppText>
              </View>
            </View>
            <View style={styles.field}>
              <AppText variant="caption">PROGRAM NAME</AppText>
              <TextInput
                maxLength={120}
                onChangeText={setName}
                placeholder="e.g. Upper / Lower"
                placeholderTextColor={colors.muted}
                style={styles.input}
                testID="program-name"
                value={name}
              />
            </View>
            <View style={styles.field}>
              <AppText variant="caption">TRAINING DAYS PER CYCLE</AppText>
              <View style={styles.chips}>
                {[1, 2, 3, 4, 5, 6].map((days) => (
                  <OptionChip
                    key={days}
                    label={`${days}`}
                    onPress={() => setDaysPerWeek(days)}
                    selected={daysPerWeek === days}
                  />
                ))}
              </View>
            </View>
            <Button
              disabled={busy || name.trim().length === 0}
              label={busy ? "Creating program…" : "Create empty program"}
              onPress={() => void addProgram()}
              testID="create-program"
            />
          </Card>
        </>
      ) : (
        <UpgradePrompt
          title="Your Free program is already in use"
          description="You can keep editing it. Premium unlocks multiple saved training programs."
        />
      )}

      <SectionHeader
        description="Tap a program to rename days, edit prescribed sets, or add exercises."
        title="Saved programs"
        detail={`${programs.length} total`}
      />

      {loading ? (
        <Card>
          <AppText>Loading programs…</AppText>
        </Card>
      ) : programs.length === 0 ? (
        <Card style={styles.emptyCard}>
          <AppText variant="heading">No program yet</AppText>
          <AppText color={colors.muted}>
            Create one above, then add exercises to each training day.
          </AppText>
        </Card>
      ) : (
        <View style={styles.list}>
          {programs.map((program) => (
            <Card
              key={program.id}
              onPress={() =>
                router.push({
                  pathname: "/programs/[id]",
                  params: { id: program.id },
                })
              }
              style={styles.programCard}
            >
              <View style={styles.rowTop}>
                <View style={styles.copy}>
                  <AppText variant="heading">{program.name}</AppText>
                  <AppText variant="caption" color={colors.muted}>
                    {program.daysPerWeek} training days ·{" "}
                    {program.days.reduce(
                      (total, day) => total + day.exercises.length,
                      0,
                    )}{" "}
                    planned exercises
                  </AppText>
                </View>
                <StatusPill
                  color={program.isActive ? colors.accent : colors.muted}
                  compact
                  label={program.isActive ? "Active" : "Paused"}
                />
              </View>
              <AppText variant="label" color={colors.accent}>
                Edit program →
              </AppText>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  starterCard: {
    gap: 18,
    marginBottom: 14,
    backgroundColor: colors.accentSoft,
    borderColor: colors.borderStrong,
  },
  createCard: { gap: 16, marginBottom: 8 },
  field: { gap: 7 },
  input: {
    minHeight: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.ink,
    paddingHorizontal: 15,
    fontSize: 16,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  templateSummary: {
    gap: 8,
    padding: 15,
    borderRadius: 15,
    backgroundColor: colors.backgroundRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayPreviewList: { gap: 9, marginTop: 4 },
  dayPreview: { flexDirection: "row", alignItems: "center", gap: 10 },
  dayNumber: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
  accessNotice: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.amberSoft,
  },
  rowTop: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  copy: { flex: 1, gap: 4 },
  list: { gap: 10 },
  programCard: { gap: 14 },
  emptyCard: { gap: 7 },
  errorCard: {
    gap: 10,
    marginBottom: 14,
    backgroundColor: colors.redSoft,
    borderColor: "#663031",
  },
});
