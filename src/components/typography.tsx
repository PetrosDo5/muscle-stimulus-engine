import type { PropsWithChildren } from "react";
import { StyleSheet, Text, type TextProps } from "react-native";
import { colors } from "@/constants/colors";

type AppTextProps = PropsWithChildren<
  TextProps & {
    variant?: "display" | "title" | "heading" | "body" | "caption" | "label";
    color?: string;
  }
>;

export function AppText({
  variant = "body",
  color,
  style,
  children,
  ...props
}: AppTextProps) {
  return (
    <Text
      {...props}
      style={[styles.base, styles[variant], color ? { color } : null, style]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: { color: colors.ink, letterSpacing: -0.15 },
  display: {
    fontSize: 40,
    lineHeight: 44,
    fontWeight: "800",
    letterSpacing: -1.6,
  },
  title: {
    fontSize: 30,
    lineHeight: 35,
    fontWeight: "800",
    letterSpacing: -1,
  },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "500" },
  label: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: "700",
    letterSpacing: 0.25,
  },
  caption: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
    color: colors.muted,
  },
});
