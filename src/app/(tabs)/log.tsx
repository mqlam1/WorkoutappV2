import React, { useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Card } from "@/components/Card";
import { useSessions } from "@/hooks/useSessions";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { formatDate, formatDuration } from "@/lib/format";
import { colors, spacing } from "@/theme";

export default function HistoryScreen() {
  const { sessions, refresh } = useSessions();
  const { exercises } = useExerciseLibrary();

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.subtitle}>A complete record of every workout you&apos;ve logged.</Text>

      {sessions.length === 0 ? (
        <Text style={styles.empty}>Nothing logged yet. Finish a workout to see it here.</Text>
      ) : (
        <>
          <Text style={styles.count}>
            {sessions.length} workout{sessions.length === 1 ? "" : "s"} logged
          </Text>
          {sessions.map((s) => {
            const exerciseNames = s.entries
              .map((e) => exercises.find((ex) => ex.id === e.exerciseId)?.name ?? "Exercise")
              .join(", ");
            const totalSets = s.entries.reduce((sum, e) => sum + e.sets.length, 0);
            const duration = s.endedAt ? formatDuration(Math.round((s.endedAt - s.startedAt) / 1000)) : null;
            // Burpee Pacer and Shadow Boxing sessions are always a single exercise/set;
            // show the rep/round count right after the set count, since that's the number
            // that matters there, not the (always-1) set count on its own.
            const singleSet = s.entries.length === 1 ? s.entries[0].sets[0] : undefined;
            const extraLabel =
              s.entries.length === 1 && s.entries[0].exerciseId === "burpee-pacer" && singleSet?.reps != null
                ? `${singleSet.reps} rep${singleSet.reps === 1 ? "" : "s"}`
                : s.entries.length === 1 && s.entries[0].exerciseId === "shadow-boxing" && singleSet?.rounds != null
                  ? `${singleSet.rounds} round${singleSet.rounds === 1 ? "" : "s"}`
                  : undefined;
            return (
              <Pressable key={s.id} onPress={() => router.push(`/session/${s.id}`)}>
                <Card style={styles.sessionCard}>
                  <View style={styles.sessionHeader}>
                    <Text style={styles.sessionDate}>{formatDate(s.date)}</Text>
                    {duration ? <Text style={styles.sessionDuration}>{duration}</Text> : null}
                  </View>
                  <Text style={styles.sessionExercises} numberOfLines={2}>
                    {exerciseNames || "No exercises"}
                  </Text>
                  <Text style={styles.sessionMeta}>
                    {s.entries.length} exercise{s.entries.length === 1 ? "" : "s"} · {totalSets} set
                    {totalSets === 1 ? "" : "s"}
                    {extraLabel ? ` · ${extraLabel}` : ""}
                  </Text>
                  {s.notes ? <Text style={styles.sessionNotes}>{s.notes}</Text> : null}
                </Card>
              </Pressable>
            );
          })}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  subtitle: { color: colors.textMuted, fontSize: 15 },
  count: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  empty: { color: colors.textMuted },
  sessionCard: { gap: 4 },
  sessionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sessionDate: { color: colors.text, fontWeight: "700" },
  sessionDuration: { color: colors.textMuted, fontSize: 13, fontVariant: ["tabular-nums"] },
  sessionExercises: { color: colors.textMuted, fontSize: 13 },
  sessionMeta: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  sessionNotes: { color: colors.textMuted, fontSize: 13 },
});
