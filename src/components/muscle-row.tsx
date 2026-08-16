import { StyleSheet, View } from "react-native";
import { colors, statusColors } from "@/constants/colors";
import { getMuscleName } from "@/domain/model/names";
import type { MuscleCompletion } from "@/domain/model/types";
import { Card } from "./card";
import { ProgressBar } from "./progress-bar";
import { StatusPill } from "./status-pill";
import { AppText } from "./typography";

type MuscleRowProps = {
  completion: MuscleCompletion;
  onPress?: () => void;
};

const statusLabels = {
  minimal: "Not started",
  under: "Building",
  onTarget: "On target",
  over: "Above target",
} as const;

export function MuscleRow({ completion, onPress }: MuscleRowProps) {
  const percentage = Math.round(completion.completionRatio * 100);
  const color = statusColors[completion.status];

  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.copy}>
          <AppText variant="heading">
            {getMuscleName(completion.muscleId)}
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            {Math.round(completion.ect)} of {completion.targetEct} weekly
            stimulus
          </AppText>
        </View>
        <View style={styles.score}>
          <AppText variant="heading" color={color}>
            {percentage}%
          </AppText>
          <StatusPill
            color={color}
            compact
            label={statusLabels[completion.status]}
          />
        </View>
      </View>
      <ProgressBar
        color={color}
        progress={completion.displayRatio / 1.5}
        height={7}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 17, gap: 14 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  copy: { gap: 2, flex: 1 },
  score: { alignItems: "flex-end", gap: 6 },
});
