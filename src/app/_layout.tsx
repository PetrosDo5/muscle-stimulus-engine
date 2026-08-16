import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppText } from "@/components/typography";
import { colors } from "@/constants/colors";
import { AuthProvider, useAuth } from "@/services/auth/auth-provider";

function AppNavigator() {
  const { access, loading, session } = useAuth();

  return (
    <View style={styles.navigator}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "fade_from_bottom",
        }}
      >
        <Stack.Screen name="reset-password" />
        <Stack.Protected guard={!session}>
          <Stack.Screen name="auth" />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(session)}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="exercise-picker"
            options={{ presentation: "modal" }}
          />
          <Stack.Screen
            name="exercise/[id]"
            options={{ presentation: "card" }}
          />
          <Stack.Screen
            name="muscle/[id]"
            options={{ presentation: "formSheet" }}
          />
          <Stack.Screen name="history/index" />
          <Stack.Screen name="history/[id]" />
          <Stack.Screen
            name="workout-date-time"
            options={{ presentation: "card" }}
          />
          <Stack.Screen name="subscription" />
          <Stack.Screen name="programs/index" />
          <Stack.Screen name="programs/[id]" />
          <Stack.Screen name="program-start" />
          <Stack.Screen name="export-data" />
          <Stack.Screen name="guide" />
          <Stack.Screen
            name="program-exercise-picker"
            options={{ presentation: "modal" }}
          />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(session) && access.role === "admin"}>
          <Stack.Screen name="admin/index" />
        </Stack.Protected>
      </Stack>

      {loading ? (
        <View style={styles.loading}>
          <View style={styles.mark}>
            <AppText variant="heading" color={colors.accentInk}>
              M
            </AppText>
          </View>
          <AppText variant="caption">Loading your account…</AppText>
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1 },
        },
      }),
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <StatusBar style="light" />
            <AppNavigator />
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  navigator: { flex: 1 },
  loading: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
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
