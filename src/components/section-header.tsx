import { StyleSheet, View } from "react-native";
import { colors } from "@/constants/colors";
import { AppText } from "./typography";

type SectionHeaderProps = {
  title: string;
  eyebrow?: string;
  detail?: string;
  description?: string;
};

export function SectionHeader({
  title,
  eyebrow,
  detail,
  description,
}: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        {eyebrow ? (
          <AppText variant="caption" color={colors.accent}>
            {eyebrow.toUpperCase()}
          </AppText>
        ) : null}
        <AppText variant="heading">{title}</AppText>
        {description ? (
          <AppText variant="caption" color={colors.muted}>
            {description}
          </AppText>
        ) : null}
      </View>
      {detail ? <AppText variant="caption">{detail}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: 28,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 16,
  },
  copy: { gap: 4, flex: 1 },
});
