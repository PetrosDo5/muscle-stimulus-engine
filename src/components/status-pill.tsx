import { StyleSheet, View } from "react-native";
import { colors } from "@/constants/colors";
import { AppText } from "./typography";

type StatusPillProps = {
  label: string;
  color?: string;
  compact?: boolean;
};

export function StatusPill({
  label,
  color = colors.accent,
  compact = false,
}: StatusPillProps) {
  return (
    <View
      style={[
        styles.pill,
        compact ? styles.compact : null,
        { borderColor: `${color}55` },
      ]}
    >
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText variant="caption" color={color}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderWidth: 1,
    borderRadius: 999,
    backgroundColor: "#FFFFFF07",
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  compact: { paddingHorizontal: 8, paddingVertical: 5 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
