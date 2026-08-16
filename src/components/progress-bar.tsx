import { StyleSheet, View } from "react-native";
import { colors } from "@/constants/colors";

type ProgressBarProps = {
  progress: number;
  color?: string;
  height?: number;
};

export function ProgressBar({
  progress,
  color = colors.accent,
  height = 8,
}: ProgressBarProps) {
  const safeProgress = Math.max(0, Math.min(progress, 1));
  return (
    <View style={[styles.track, { height }]}>
      <View
        testID="progress-fill"
        style={[
          styles.fill,
          { backgroundColor: color, width: `${safeProgress * 100}%` },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: "100%",
    backgroundColor: colors.surfaceRaised,
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 999 },
});
