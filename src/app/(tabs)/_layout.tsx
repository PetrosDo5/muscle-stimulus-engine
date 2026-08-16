import { Tabs } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { StyleSheet, Text } from "react-native";
import { colors } from "@/constants/colors";

const homeIcon: SymbolViewProps["name"] = {
  ios: "house.fill",
  android: "home",
  web: "home",
};

const icons: Record<string, SymbolViewProps["name"]> = {
  home: homeIcon,
  workout: {
    ios: "plus.circle.fill",
    android: "fitness_center",
    web: "fitness_center",
  },
  workouts: {
    ios: "calendar",
    android: "history",
    web: "history",
  },
  muscles: {
    ios: "figure.strengthtraining.traditional",
    android: "body_system",
    web: "body_system",
  },
  progress: {
    ios: "chart.xyaxis.line",
    android: "monitoring",
    web: "monitoring",
  },
  settings: {
    ios: "gearshape.fill",
    android: "settings",
    web: "settings",
  },
};

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarShowLabel: true,
        tabBarLabelStyle: styles.label,
        tabBarStyle: styles.bar,
        tabBarIcon: ({ color, focused }) => (
          <SymbolView
            fallback={<Text style={[styles.fallbackIcon, { color }]}>•</Text>}
            name={icons[route.name] ?? homeIcon}
            size={focused ? 23 : 21}
            tintColor={color}
          />
        ),
      })}
    >
      <Tabs.Screen name="home" options={{ title: "Home" }} />
      <Tabs.Screen name="workout" options={{ title: "Start" }} />
      <Tabs.Screen name="workouts" options={{ title: "Workouts" }} />
      <Tabs.Screen name="muscles" options={{ title: "Muscles" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
      <Tabs.Screen name="settings" options={{ title: "Settings" }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    height: 86,
    paddingTop: 10,
    paddingBottom: 18,
    backgroundColor: "#07120DF8",
    borderTopColor: colors.border,
    borderTopWidth: 1,
    boxShadow: "0 -8px 18px rgba(0, 0, 0, 0.22)",
    elevation: 12,
  },
  label: { fontSize: 9, fontWeight: "700", letterSpacing: 0.1 },
  fallbackIcon: {
    width: 22,
    height: 22,
    textAlign: "center",
    fontSize: 22,
    lineHeight: 22,
    fontWeight: "700",
  },
});
