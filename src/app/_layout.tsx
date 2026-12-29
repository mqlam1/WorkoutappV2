import React, { useEffect } from "react";
import { Platform } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setAudioModeAsync } from "expo-audio";
import { getMaleVoiceId } from "@/lib/voice";
import { ActiveWorkoutProvider } from "@/store/activeWorkout";
import { ActiveProgramProvider } from "@/store/activeProgram";
import { ExerciseLibraryProvider } from "@/store/exerciseLibrary";
import { WarmupProgressProvider } from "@/store/warmupProgress";
import { ConfirmProvider } from "@/components/ConfirmDialog";
import { colors } from "@/theme";
import { redesignHeader } from "@/redesign";

export default function RootLayout() {
  // Configured once per app launch — every timer screen (circuit, warmup,
  // pacer, shadow-boxing) used to call this itself on its own mount, which
  // meant the global audio session got reconfigured over and over as the
  // user navigated between them in one session, a likely source of audio
  // going silent partway through a session rather than at launch.
  useEffect(() => {
    if (Platform.OS === "web") return;
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: "mixWithOthers",
      shouldPlayInBackground: false,
    }).catch(() => {});
    // Kicked off here so the voice is already resolved by the time the user
    // reaches a timer screen, instead of adding a lookup delay to the very
    // first announcement.
    getMaleVoiceId();
  }, []);

  return (
    <SafeAreaProvider>
      <ConfirmProvider>
        <ExerciseLibraryProvider>
          <ActiveProgramProvider>
            <ActiveWorkoutProvider>
              <WarmupProgressProvider>
                <StatusBar style="light" />
                <Stack
                  screenOptions={{
                    headerStyle: { backgroundColor: colors.bg },
                    headerTintColor: colors.text,
                    headerBackButtonDisplayMode: "minimal",
                    contentStyle: { backgroundColor: colors.bg },
                  }}
                >
                  <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Home" }} />
                  <Stack.Screen name="movements" options={{ title: "Movement Library", ...redesignHeader }} />
                  <Stack.Screen name="plan/[id]" options={{ title: "Program", ...redesignHeader }} />
                  <Stack.Screen name="day/[planId]/[dayIndex]" options={{ title: "Day", ...redesignHeader }} />
                  <Stack.Screen name="session/[id]" options={{ title: "Workout" }} />
                  <Stack.Screen name="active-workout" options={{ headerShown: false, gestureEnabled: false }} />
                  <Stack.Screen name="new-exercise" options={{ title: "New Exercise", presentation: "modal" }} />
                  <Stack.Screen name="pacer" options={{ title: "Burpee Pacer", ...redesignHeader }} />
                  <Stack.Screen name="shadow-boxing" options={{ title: "Shadow Boxing", ...redesignHeader }} />
                  <Stack.Screen name="circuit-timer" options={{ headerShown: false, gestureEnabled: false }} />
                  <Stack.Screen name="freestyle" options={{ title: "Freestyle", ...redesignHeader }} />
                  <Stack.Screen name="freestyle-run" options={{ headerShown: false, gestureEnabled: false }} />
                  <Stack.Screen name="warmup-timer" options={{ headerShown: false, gestureEnabled: false }} />
                </Stack>
              </WarmupProgressProvider>
            </ActiveWorkoutProvider>
          </ActiveProgramProvider>
        </ExerciseLibraryProvider>
      </ConfirmProvider>
    </SafeAreaProvider>
  );
}
