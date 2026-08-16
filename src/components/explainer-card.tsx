import type { PropsWithChildren } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { colors } from "@/constants/colors";
import { Card } from "./card";
import { AppText } from "./typography";

type ExplainerTone = "accent" | "blue" | "amber" | "neutral";

type ExplainerCardProps = PropsWithChildren<{
  eyebrow?: string;
  title: string;
  description?: string;
  symbol?: string;
  tone?: ExplainerTone;
  style?: ViewStyle;
}>;

const toneColors: Record<
  ExplainerTone,
  { background: string; border: string; foreground: string }
> = {
  accent: {
    background: colors.accentSoft,
    border: colors.borderStrong,
    foreground: colors.accent,
  },
  blue: {
    background: colors.blueSoft,
    border: "#29446C",
    foreground: colors.blue,
  },
  amber: {
    background: colors.amberSoft,
    border: "#5A4022",
    foreground: colors.amber,
  },
  neutral: {
    background: colors.surfaceSoft,
    border: colors.border,
    foreground: colors.inkSoft,
  },
};

export function ExplainerCard({
  eyebrow,
  title,
  description,
  symbol = "i",
  tone = "accent",
  style,
  children,
}: ExplainerCardProps) {
  const palette = toneColors[tone];

  return (
    <Card
      style={[
        styles.card,
        { backgroundColor: palette.background, borderColor: palette.border },
        ...(style ? [style] : []),
      ]}
    >
      <View
        style={[styles.symbol, { borderColor: palette.border }]}
        accessibilityElementsHidden
      >
        <AppText variant="label" color={palette.foreground}>
          {symbol}
        </AppText>
      </View>
      <View style={styles.copy}>
        {eyebrow ? (
          <AppText variant="caption" color={palette.foreground}>
            {eyebrow.toUpperCase()}
          </AppText>
        ) : null}
        <AppText variant="heading">{title}</AppText>
        {description ? (
          <AppText color={colors.mutedStrong}>{description}</AppText>
        ) : null}
        {children}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  symbol: {
    width: 34,
    height: 34,
    flexShrink: 0,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF0A",
  },
  copy: { flex: 1, gap: 6 },
});
