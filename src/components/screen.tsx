import type { PropsWithChildren, ReactNode } from "react";
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewProps,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/constants/colors";
import { layout } from "@/constants/layout";

type ScreenProps = PropsWithChildren<{
  scroll?: boolean;
  rightAccessory?: ReactNode;
  contentStyle?: ViewStyle;
  testID?: string;
}> &
  Pick<ScrollViewProps, "keyboardShouldPersistTaps">;

export function Screen({
  children,
  scroll = true,
  contentStyle,
  testID,
  keyboardShouldPersistTaps = "handled",
}: ScreenProps) {
  const { width } = useWindowDimensions();
  const horizontalPadding =
    width >= 900 ? layout.pagePaddingWide : layout.pagePadding;
  const content = (
    <View
      style={[
        styles.content,
        { paddingHorizontal: horizontalPadding },
        contentStyle,
      ]}
      testID={testID}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={styles.safeArea}>
      <View style={styles.ambientTop} />
      <View style={styles.ambientBottom} />
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          showsVerticalScrollIndicator={false}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: colors.background,
  },
  scrollContent: { flexGrow: 1, paddingBottom: 132 },
  content: {
    flex: 1,
    width: "100%",
    maxWidth: layout.contentMaxWidth,
    alignSelf: "center",
    paddingTop: 22,
  },
  ambientTop: {
    position: "absolute",
    width: 420,
    height: 420,
    borderRadius: 210,
    top: -300,
    right: -180,
    backgroundColor: colors.accentSoft,
    opacity: 0.58,
    pointerEvents: "none",
  },
  ambientBottom: {
    position: "absolute",
    width: 360,
    height: 360,
    borderRadius: 180,
    bottom: -280,
    left: -220,
    backgroundColor: colors.blueSoft,
    opacity: 0.28,
    pointerEvents: "none",
  },
});
