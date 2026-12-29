import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { demoFor } from "@/lib/moves";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { SetInputRow } from "@/components/SetInputRow";
import { ExercisePicker } from "@/components/ExercisePicker";
import { Countdown } from "@/components/Timer";
import { useConfirm } from "@/components/ConfirmDialog";
import { useActiveWorkout } from "@/store/activeWorkout";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { useElapsed } from "@/hooks/useElapsed";
import { formatSet } from "@/lib/format";
import { Exercise, SetEntry } from "@/types";
import { colors, spacing, typography } from "@/theme";

const REST_PRESETS = [30, 60, 90, 120];

export default function ActiveWorkoutScreen() {
  const {
    session,
    timerStarted,
    startWorkout,
    beginTimer,
    addExercise,
    addSet,
    removeSet,
    removeExercise,
    finishWorkout,
    cancelWorkout,
  } = useActiveWorkout();
  const { exercises } = useExerciseLibrary();
  const confirm = useConfirm();
  const insets = useSafeAreaInsets();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [restSeconds, setRestSeconds] = useState(60);
  const [showRestTimer, setShowRestTimer] = useState(false);
  const [restSignal, setRestSignal] = useState(0);
  const elapsed = useElapsed(timerStarted ? session?.startedAt ?? null : null);

  const handleAddSet = (exerciseId: string, set: Omit<SetEntry, "id" | "completedAt">) => {
    addSet(exerciseId, set);
    setShowRestTimer(true);
    setRestSignal((n) => n + 1);
  };

  if (!session) {
    return (
      <View style={[styles.emptyScreen, { paddingTop: insets.top + spacing.lg }]}>
        <Text style={typography.heading}>No workout in progress</Text>
        <Text style={styles.emptyText}>Start a free workout, or pick a program from the Program tab for a guided session.</Text>
        <Button title="Start Workout" onPress={() => startWorkout()} />
        <Button title="Browse Programs" variant="secondary" onPress={() => router.push("/(tabs)/plans")} />
        <Button title="Close" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  const handleFinish = async () => {
    const ok = await confirm({ title: "Finish workout?", message: "This will save your logged sets.", confirmLabel: "Finish" });
    if (ok) {
      await finishWorkout();
      router.back();
    }
  };

  const handleRemoveExercise = async (exercise: Exercise, setCount: number) => {
    const ok = await confirm({
      title: `Remove ${exercise.name}?`,
      message:
        setCount > 0
          ? `Its ${setCount} logged set${setCount === 1 ? "" : "s"} will be deleted.`
          : "It will be taken out of this workout.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (ok) removeExercise(exercise.id);
  };

  const handleRemoveSet = async (exercise: Exercise, set: SetEntry, setNumber: number) => {
    const ok = await confirm({
      title: `Delete set ${setNumber}?`,
      message: `${exercise.name}: ${formatSet(set)}`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) removeSet(exercise.id, set.id);
  };

  const handleDiscard = async () => {
    const ok = await confirm({
      title: "Discard workout?",
      message: "Nothing will be saved.",
      confirmLabel: "Discard",
      cancelLabel: "Keep going",
      destructive: true,
    });
    if (ok) {
      cancelWorkout();
      router.back();
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* The number pad has no Done key, so dragging or tapping outside the
          inputs dismisses it; "handled" lets Add work on the first tap. */}
      <ScrollView
        contentContainerStyle={styles.content}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.headerRow}>
          <Text style={typography.title}>Today’s Workout</Text>
          {timerStarted && <Text style={styles.elapsed}>⏱ {elapsed.formatted}</Text>}
        </View>

        <Card>
          <Pressable onPress={() => setShowRestTimer((v) => !v)}>
            <Text style={styles.restToggle}>{showRestTimer ? "Hide rest timer ▲" : "Rest timer ▼"}</Text>
          </Pressable>
          {/* Stays mounted (just hidden) so the countdown's running state survives
              toggling this section closed, and so restartSignal only ever fires
              on a genuine new set, never on a remount. */}
          <View style={[{ marginTop: spacing.sm }, !showRestTimer && styles.hidden]}>
            <View style={styles.presetRow}>
              {REST_PRESETS.map((p) => (
                <Pressable
                  key={p}
                  style={[styles.preset, restSeconds === p && styles.presetActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: restSeconds === p }}
                  onPress={() => setRestSeconds(p)}
                >
                  <Text style={styles.presetText}>{p}s</Text>
                </Pressable>
              ))}
            </View>
            <Countdown seconds={restSeconds} restartSignal={restSignal} />
          </View>
        </Card>

        {session.entries.length === 0 && (
          <Text style={styles.emptyText}>No exercises yet — add one below to start logging sets.</Text>
        )}

        {session.entries.map((entry) => {
          const exercise = exercises.find((e) => e.id === entry.exerciseId);
          if (!exercise) return null;
          return (
            <Card key={entry.id} style={styles.exerciseCard}>
              <View style={styles.exerciseHeader}>
                <Text style={styles.exerciseName}>{exercise.name}</Text>
                <Pressable
                  style={styles.removeButton}
                  onPress={() => handleRemoveExercise(exercise, entry.sets.length)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${exercise.name}`}
                >
                  <Text style={styles.removeExercise}>Remove</Text>
                </Pressable>
              </View>

              {demoFor(exercise.id) && (
                <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/movements", params: { id: exercise.id } })}>
                  <Text style={{ color: colors.primary, fontWeight: "600", paddingVertical: 6 }}>▷  Watch {exercise.name}</Text>
                </Pressable>
              )}
              {entry.sets.map((set, i) => (
                <View key={set.id} style={styles.setRow}>
                  <Text style={styles.setText}>
                    Set {i + 1}: {formatSet(set)}
                  </Text>
                  <Pressable
                    style={styles.removeButton}
                    onPress={() => handleRemoveSet(exercise, set, i + 1)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete set ${i + 1} of ${exercise.name}`}
                  >
                    <Text style={styles.removeSet}>✕</Text>
                  </Pressable>
                </View>
              ))}

              <SetInputRow exercise={exercise} onAddSet={(set) => handleAddSet(exercise.id, set)} />
            </Card>
          );
        })}

        <Button title="+ Add Exercise" variant="secondary" onPress={() => setPickerOpen(true)} />
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button title="Discard" variant="danger" onPress={handleDiscard} style={styles.footerBtn} />
        {timerStarted ? (
          <Button title="Finish Workout" onPress={handleFinish} style={styles.footerBtn} />
        ) : (
          <Button title="Start Workout" onPress={beginTimer} style={styles.footerBtn} />
        )}
      </View>

      <ExercisePicker
        visible={pickerOpen}
        exercises={exercises}
        excludeIds={session.entries.map((e) => e.exerciseId)}
        onSelect={(ex) => {
          addExercise(ex.id);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  emptyScreen: { flex: 1, backgroundColor: colors.bg, padding: spacing.lg, gap: spacing.md, justifyContent: "center" },
  emptyText: { color: colors.textMuted, fontSize: 14 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  elapsed: { color: colors.textMuted, fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  restToggle: { color: colors.primary, fontWeight: "700" },
  hidden: { display: "none" },
  presetRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  preset: {
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetActive: { backgroundColor: colors.primaryMuted, borderColor: colors.primary },
  presetText: { color: colors.text, fontWeight: "600" },
  exerciseCard: { gap: spacing.sm },
  exerciseHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  exerciseName: { flex: 1, color: colors.text, fontSize: 17, fontWeight: "700" },
  removeExercise: { color: colors.textMuted, fontSize: 13 },
  setRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  setText: { flex: 1, color: colors.text, fontSize: 14 },
  removeSet: { color: colors.textMuted, fontSize: 16 },
  // 44pt is Apple's minimum comfortable tap target.
  removeButton: { minWidth: 44, minHeight: 44, alignItems: "flex-end", justifyContent: "center" },
  footer: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  footerBtn: { flex: 1 },
});
