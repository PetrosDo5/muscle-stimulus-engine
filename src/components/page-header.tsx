import { StyleSheet, View } from "react-native";
import { colors } from "@/constants/colors";
import { AppText } from "./typography";

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
  badge?: string;
};

export function PageHeader({
  eyebrow,
  title,
  description,
  badge,
}: PageHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <AppText variant="caption" color={colors.accent}>
          {eyebrow.toUpperCase()}
        </AppText>
        {badge ? (
          <View style={styles.badge}>
            <View style={styles.badgeDot} />
            <AppText variant="caption" color={colors.accent}>
              {badge.toUpperCase()}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="title">{title}</AppText>
      <AppText color={colors.mutedStrong}>{description}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 8, marginBottom: 24 },
  topRow: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.accent,
  },
});
