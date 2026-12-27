import React from "react";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "@/theme";
import { redesignHeader, redesignTabBar } from "@/redesign";

function tabIcon(name: keyof typeof Ionicons.glyphMap) {
  return function TabIcon({ color, size }: { color: unknown; size: number }) {
    return (
      <Ionicons name={name} color={(color as string) ?? colors.text} size={size} />
    );
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        tabBarStyle: { backgroundColor: colors.bgElevated, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      {/* Home has the redesigned look and draws its own title. */}
      <Tabs.Screen
        name="index"
        options={{ title: "Home", headerShown: false, tabBarIcon: tabIcon("home"), ...redesignTabBar }}
      />
      <Tabs.Screen name="log" options={{ title: "History", tabBarIcon: tabIcon("receipt") }} />
      <Tabs.Screen
        name="plans"
        options={{ title: "Program", tabBarIcon: tabIcon("list"), ...redesignHeader, ...redesignTabBar }}
      />
      <Tabs.Screen name="progress" options={{ title: "Progress", tabBarIcon: tabIcon("stats-chart") }} />
      <Tabs.Screen name="settings" options={{ title: "Settings", tabBarIcon: tabIcon("settings") }} />
    </Tabs>
  );
}
