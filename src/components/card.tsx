import type { PropsWithChildren } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type ViewStyle,
} from "react-native";
import { colors } from "@/constants/colors";
import { layout } from "@/constants/layout";

type CardProps = PropsWithChildren<{
  style?: ViewStyle | ViewStyle[];
  onPress?: PressableProps["onPress"];
  testID?: string;
}>;

export function Card({ style, onPress, children, testID }: CardProps) {
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [
          styles.card,
          style,
          pressed ? styles.pressed : null,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[styles.card, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 20,
    boxShadow: "0 10px 24px rgba(0, 0, 0, 0.16)",
    elevation: 3,
  },
  pressed: { opacity: 0.86, transform: [{ scale: 0.992 }] },
});
