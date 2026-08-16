import { Redirect } from "expo-router";
import { StyleSheet, View } from "react-native";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { useAppStore } from "@/state/app-store";
import { useStoreHydrated } from "@/state/use-store-hydrated";

export default function IndexScreen() {
  const hydrated = useStoreHydrated();
  const onboardingComplete = useAppStore(
    (state) => state.profile.onboardingComplete,
  );

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <View style={styles.mark}>
          <AppText variant="heading" color={colors.accentInk}>
            M
          </AppText>
        </View>
        <AppText variant="caption">Loading your training week…</AppText>
      </View>
    );
  }

  return (
    <Redirect href={onboardingComplete ? "/(tabs)/home" : "/onboarding"} />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    backgroundColor: colors.background,
  },
  mark: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accent,
  },
});
