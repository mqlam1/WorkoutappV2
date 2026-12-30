import React, { useCallback } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router, useFocusEffect, Stack } from "expo-router";
import { Button } from "@/components/Button";
import { demoFor } from "@/lib/moves";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { MusicLinks } from "@/components/MusicLinks";
import { useConfirm } from "@/components/ConfirmDialog";
import { usePlans } from "@/hooks/usePlans";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { useActiveWorkout } from "@/store/activeWorkout";
import { useActiveProgram } from "@/store/activeProgram";
import { useWarmupProgress, warmupDayKey } from "@/store/warmupProgress";
import { buildDayWarmup, circuitDurationSec, WARMUP_ROUNDS } from "@/lib/plans";
import { formatDuration } from "@/lib/format";
import { redesignColors, useRedesignFonts } from "@/redesign";
import { spacing } from "@/theme";

export default function DayDetailScreen() {
  const { planId, dayIndex: dayIndexParam } = useLocalSearchParams<{ planId: string; dayIndex: string }>();
  const dayIndex = Number(dayIndexParam);
  const { plans, refresh: refreshPlans } = usePlans();
  const { exercises } = useExerciseLibrary();
  const { session, startWorkout } = useActiveWorkout();
  const { program, setDayIndex } = useActiveProgram();
  const { isDone } = useWarmupProgress();
  const confirm = useConfirm();
  const insets = useSafeAreaInsets();
  const fonts = useRedesignFonts();

  useFocusEffect(
    useCallback(() => {
      refreshPlans();
    }, [refreshPlans])
  );

  const plan = plans.find((p) => p.id === planId);
  const day = plan?.days[dayIndex];

  if (!plan || !day) {
    return (
      <View style={[styles.screen, { padding: spacing.md }]}>
        <Text style={styles.muted}>Day not found.</Text>
      </View>
    );
  }

  const warmupIsDone = isDone(warmupDayKey(plan.id, dayIndex));
  const isActiveProgramDay = program?.planId === plan.id && program.dayIndex === dayIndex;

  const handleStartWarmup = () => {
    router.push({ pathname: "/warmup-timer", params: { planId: plan.id, dayIndex: String(dayIndex) } });
  };

  const handleStartWorkout = async () => {
    const onComplete = isActiveProgramDay ? () => setDayIndex((dayIndex + 1) % plan.days.length) : undefined;
    const notes = day.circuit ? `${plan.name} · ${day.name}` : undefined;
    // Warmup now lives entirely in its own screen, so the circuit itself
    // never runs its built-in warmup phase.
    const circuitConfig = day.circuit ? { ...day.circuit, warmupSec: 0 } : day.circuit;
    const begin = () => {
      startWorkout(day.items, onComplete, circuitConfig, notes);
      router.push(day.circuit ? "/circuit-timer" : "/active-workout");
    };
    if (session) {
      const ok = await confirm({
        title: "Replace active workout?",
        message: "You already have a workout in progress.",
        confirmLabel: "Start new",
        destructive: true,
      });
      if (ok) begin();
    } else {
      begin();
    }
  };

  const warmupSteps = buildDayWarmup(day);
  const warmupTotalSec = warmupSteps.reduce((sum, step) => sum + step.durationSec, 0);
  const workoutTotalSec = day.circuit ? circuitDurationSec(day.circuit, day.items.length) : 0;
  const dayTotalSec = warmupTotalSec + workoutTotalSec;

  return (
    <>
      {/* The day name is drawn large in the page, so the header only keeps Back. */}
      <Stack.Screen
        options={{ title: "" }}
      />
      <View style={styles.screen}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <View style={styles.titleRow}>
            <View style={styles.titleNames}>
              <Text style={[styles.title, fonts.display]}>{day.name}</Text>
              <Text style={[styles.muted, fonts.body]}>{plan.name}</Text>
            </View>
            <Text style={[styles.duration, fonts.display]} accessibilityLabel={`Total time ${formatDuration(dayTotalSec)}`}>
              {formatDuration(dayTotalSec)}
            </Text>
          </View>

          {day.circuit && (
            <Text style={[styles.protocol, fonts.body]}>
              {day.circuit.rounds} rounds. {day.circuit.workSec} seconds of work (as many reps as you can),{" "}
              {day.circuit.restSec} seconds rest, {day.circuit.roundRestSec} seconds between rounds.
            </Text>
          )}

          <View style={styles.grid}>
            {day.items.map((item, i) => (
              <View key={`${item.exerciseId}-${i}`} style={styles.tile}>
                {demoFor(item.exerciseId) ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Watch ${demoFor(item.exerciseId)?.name}`}
                    onPress={() => router.push({ pathname: "/movements", params: { id: item.exerciseId, single: "1" } })}>
                    <ExerciseSketch exerciseId={item.exerciseId} style={styles.tileSketch} />
                    <Text style={[styles.watch, fonts.strong]}>▷ Watch</Text>
                  </Pressable>
                ) : <ExerciseSketch exerciseId={item.exerciseId} style={styles.tileSketch} />}
                <Text style={[styles.tileName, fonts.strong]}>
                  {exercises.find((e) => e.id === item.exerciseId)?.name ?? item.exerciseId}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.warmupRow}>
            <View style={styles.warmupText}>
              <Text style={[styles.warmupTitle, fonts.strong]}>{warmupIsDone ? "Warm-up done ✓" : "Warm-up first"}</Text>
              <Text style={[styles.muted, fonts.body]}>
                Same moves, {WARMUP_ROUNDS} rounds, {formatDuration(warmupTotalSec)}
              </Text>
            </View>
            <Button
              title={warmupIsDone ? "Redo warm-up" : "Start warm-up"}
              variant="ghost"
              onPress={handleStartWarmup}
              style={styles.warmupButton}
              textStyle={[styles.warmupButtonText, fonts.strong]}
            />
          </View>

          <MusicLinks buttonStyle={styles.musicButton} />
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <Button
            title="Start workout"
            onPress={handleStartWorkout}
            style={styles.startButton}
            textStyle={[styles.startButtonText, fonts.strong]}
          />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.md, gap: spacing.md, paddingBottom: spacing.lg },
  muted: { color: redesignColors.textMuted, fontSize: 14 },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  titleNames: { flex: 1 },
  title: { color: redesignColors.text, fontSize: 52 },
  duration: { color: redesignColors.text, fontSize: 30, fontVariant: ["tabular-nums"] },
  protocol: { color: redesignColors.text, fontSize: 16, lineHeight: 22 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  tile: { width: "48%", backgroundColor: redesignColors.paper, borderRadius: 16, overflow: "hidden" },
  watch: { position: "absolute", bottom: 5, right: 5, color: "#fff", backgroundColor: "#090b0fe6", borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, fontSize: 12 },
  tileSketch: { width: "100%", height: 130, borderRadius: 0, backgroundColor: redesignColors.paper },
  tileName: { color: redesignColors.ink, fontSize: 15, paddingHorizontal: 12, paddingVertical: 10 },
  warmupRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: redesignColors.line,
    paddingTop: spacing.md,
  },
  warmupText: { flex: 1 },
  warmupTitle: { color: redesignColors.text, fontSize: 18 },
  warmupButton: { borderWidth: 2, borderColor: redesignColors.yellow, paddingHorizontal: spacing.md, minHeight: 48 },
  warmupButtonText: { color: redesignColors.yellow, fontSize: 16 },
  musicButton: { backgroundColor: redesignColors.inkDeep, borderColor: redesignColors.line },
  footer: { padding: spacing.md },
  startButton: { backgroundColor: redesignColors.yellow, minHeight: 56 },
  startButtonText: { color: redesignColors.ink, fontSize: 18 },
});
