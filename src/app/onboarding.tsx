import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { OptionChip } from "@/components/option-chip";
import { Screen } from "@/components/screen";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import type { TrainingDays } from "@/domain/model/types";
import { useAppStore, type Experience, type Goal } from "@/state/app-store";

const goalOptions: { value: Goal; label: string }[] = [
  { value: "build-muscle", label: "Build muscle" },
  { value: "balanced", label: "Balanced physique" },
  { value: "weak-points", label: "Bring up weak points" },
];

const experienceOptions: { value: Experience; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];

export default function OnboardingScreen() {
  const completeOnboarding = useAppStore((state) => state.completeOnboarding);
  const [goal, setGoal] = useState<Goal>("build-muscle");
  const [experience, setExperience] = useState<Experience>("beginner");
  const [trainingDays, setTrainingDays] = useState<TrainingDays>(3);

  function continueToApp() {
    completeOnboarding({ goal, experience, trainingDays });
    router.replace("/(tabs)/home");
  }

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.mark}>
          <AppText variant="heading" color={colors.accentInk}>
            M
          </AppText>
        </View>
        <AppText variant="display">Train with a clear next move.</AppText>
        <AppText color={colors.muted}>
          The engine translates your weekly program into transparent muscle
          stimulus—not readiness, fatigue, or guesswork.
        </AppText>
      </View>

      <Card style={styles.form}>
        <View style={styles.group}>
          <AppText variant="label" color={colors.muted}>
            YOUR GOAL
          </AppText>
          <View style={styles.chips}>
            {goalOptions.map((option) => (
              <OptionChip
                key={option.value}
                label={option.label}
                selected={goal === option.value}
                onPress={() => setGoal(option.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <AppText variant="label" color={colors.muted}>
            TRAINING DAYS / WEEK
          </AppText>
          <View style={styles.days}>
            {([1, 2, 3, 4, 5, 6] as TrainingDays[]).map((day) => (
              <OptionChip
                key={day}
                label={`${day}`}
                selected={trainingDays === day}
                onPress={() => setTrainingDays(day)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <AppText variant="label" color={colors.muted}>
            EXPERIENCE
          </AppText>
          <View style={styles.chips}>
            {experienceOptions.map((option) => (
              <OptionChip
                key={option.value}
                label={option.label}
                selected={experience === option.value}
                onPress={() => setExperience(option.value)}
              />
            ))}
          </View>
        </View>

        <Button
          label="Build my dashboard"
          onPress={continueToApp}
          testID="complete-onboarding"
        />
      </Card>

      <AppText variant="caption" style={styles.disclaimer}>
        ECT is a research-informed product model, not an exact physiological
        measurement or medical recommendation.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { paddingTop: 26, gap: 14, maxWidth: 620 },
  mark: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
    marginBottom: 12,
  },
  form: { marginTop: 30, gap: 26 },
  group: { gap: 11 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  days: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  disclaimer: { marginTop: 18, textAlign: "center", paddingHorizontal: 12 },
});
