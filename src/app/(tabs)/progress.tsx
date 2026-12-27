import React, { useCallback, useMemo, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { BarChart, LineChart } from "@/components/Charts";
import { useSessions } from "@/hooks/useSessions";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { totalVolumeByDay, metricForExercise, currentStreakDays, totalSetsLogged } from "@/lib/stats";
import { colors, spacing, typography } from "@/theme";
import { ExerciseField } from "@/types";

const METRIC_LABEL: Record<ExerciseField, string> = {
  reps: "Reps",
  weight: "Weight (kg)",
  duration: "Duration (sec)",
  rounds: "Rounds",
};
const METRIC_KEY: Record<ExerciseField, "reps" | "weightKg" | "durationSec" | "rounds"> = {
  reps: "reps",
  weight: "weightKg",
  duration: "durationSec",
  rounds: "rounds",
};

export default function ProgressScreen() {
  const { sessions, refresh } = useSessions();
  const { exercises } = useExerciseLibrary();

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );
  const loggedExerciseIds = useMemo(() => {
    const ids = new Set<string>();
    sessions.forEach((s) => s.entries.forEach((e) => ids.add(e.exerciseId)));
    return ids;
  }, [sessions]);
  const loggedExercises = exercises.filter((e) => loggedExerciseIds.has(e.id));

  const [selectedId, setSelectedId] = useState<string | null>(loggedExercises[0]?.id ?? null);
  const selected = loggedExercises.find((e) => e.id === selectedId) ?? loggedExercises[0];
  const [metric, setMetric] = useState<ExerciseField>(selected?.fields[0] ?? "reps");

  const volume = totalVolumeByDay(sessions);
  const hasWeightedSets = volume.some((point) => point.value > 0);
  const metricData = selected ? metricForExercise(sessions, selected.id, METRIC_KEY[metric]) : [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Text style={styles.statValue}>{sessions.length}</Text>
          <Text style={styles.statLabel}>Workouts</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={styles.statValue}>{totalSetsLogged(sessions)}</Text>
          <Text style={styles.statLabel}>Sets logged</Text>
        </Card>
        <Card style={styles.statCard}>
          <Text style={styles.statValue}>{currentStreakDays(sessions)}</Text>
          <Text style={styles.statLabel}>Day streak</Text>
        </Card>
      </View>

      {sessions.length === 0 && <Text style={styles.empty}>Finish a workout to see your progress here.</Text>}

      {hasWeightedSets && (
        <Card>
          <Text style={typography.heading}>Weighted Volume (reps × kg)</Text>
          <Text style={styles.caption}>Across weighted exercises, per day.</Text>
          <ScrollView horizontal style={{ marginTop: spacing.sm }}>
            <BarChart data={volume} />
          </ScrollView>
        </Card>
      )}

      {loggedExercises.length > 0 && (
        <Card>
          <Text style={typography.heading}>By Exercise</Text>
          <ScrollView horizontal style={styles.chipRow} showsHorizontalScrollIndicator={false}>
            {loggedExercises.map((ex) => (
              <Pressable
                key={ex.id}
                style={[styles.chip, selected?.id === ex.id && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: selected?.id === ex.id }}
                onPress={() => {
                  setSelectedId(ex.id);
                  setMetric(ex.fields[0]);
                }}
              >
                <Text style={styles.chipText}>{ex.name}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {selected && (
            <>
              <ScrollView horizontal style={styles.chipRow} showsHorizontalScrollIndicator={false}>
                {selected.fields.map((f) => (
                  <Pressable
                    key={f}
                    style={[styles.metricChip, metric === f && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: metric === f }}
                    onPress={() => setMetric(f)}
                  >
                    <Text style={styles.chipText}>{METRIC_LABEL[f]}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <ScrollView horizontal style={{ marginTop: spacing.sm }}>
                <LineChart data={metricData} />
              </ScrollView>
            </>
          )}
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  statsRow: { flexDirection: "row", gap: spacing.sm },
  statCard: { flex: 1, alignItems: "center", gap: 4 },
  statValue: { fontSize: 22, fontWeight: "800", color: colors.primary },
  statLabel: { fontSize: 13, color: colors.textMuted },
  caption: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  empty: { color: colors.textMuted, paddingVertical: spacing.md },
  chipRow: { marginTop: spacing.sm, marginBottom: spacing.xs },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  metricChip: {
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: 999,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.sm,
  },
  chipActive: { backgroundColor: colors.primaryMuted, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: "600" },
});
