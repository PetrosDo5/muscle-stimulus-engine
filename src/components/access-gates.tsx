import { router } from "expo-router";
import type { PropsWithChildren, ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import {
  canUseFeature,
  type FeatureKey,
} from "@/features/access/access-control";
import { useAppStore } from "@/state/app-store";
import { Button } from "./button";
import { Card } from "./card";
import { AppText } from "./typography";
import { colors } from "@/constants/colors";

export function PremiumBadge({ label = "PREMIUM" }: { label?: string }) {
  return (
    <View style={styles.badge}>
      <AppText variant="caption" color={colors.amber}>
        {label}
      </AppText>
    </View>
  );
}

export function UpgradePrompt({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card style={styles.upgradeCard}>
      <View style={styles.headingRow}>
        <PremiumBadge />
        <AppText variant="heading">{title}</AppText>
      </View>
      <AppText color={colors.muted}>{description}</AppText>
      <Button
        label="View Premium"
        onPress={() => router.push("/subscription")}
      />
    </Card>
  );
}

export function LockedFeatureCard({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return <UpgradePrompt title={title} description={description} />;
}

export function FeatureGate({
  feature,
  children,
  fallback,
}: PropsWithChildren<{
  feature: FeatureKey;
  fallback?: ReactNode;
}>) {
  const access = useAppStore((state) => state.access);
  if (!canUseFeature(access, feature)) return <>{fallback ?? null}</>;
  return <>{children}</>;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: "#5B4A25",
  },
  upgradeCard: {
    gap: 14,
    backgroundColor: colors.goldSoft,
    borderColor: "#5B4A25",
  },
  headingRow: { gap: 9 },
});
