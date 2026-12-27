import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useConfirm } from "@/components/ConfirmDialog";
import { useSessions } from "@/hooks/useSessions";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { formatDate, formatSet, formatDuration } from "@/lib/format";
import { colors, spacing, typography } from "@/theme";

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sessions, removeSession } = useSessions();
  const { exercises } = useExerciseLibrary();
  const confirm = useConfirm();

  const session = sessions.find((s) => s.id === id);
  if (!session) {
    return (
      <View style={styles.screen}>
        <Text style={styles.body}>Workout not found.</Text>
      </View>
    );
  }

  const durationSec = session.endedAt ? Math.round((session.endedAt - session.startedAt) / 1000) : undefined;

  const handleDelete = async () => {
    const ok = await confirm({
      title: "Delete workout?",
      message: "This can't be undone.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) {
      await removeSession(session.id);
      router.back();
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={typography.title}>{formatDate(session.date)}</Text>
      {session.notes && <Text style={styles.notes}>{session.notes}</Text>}
      {durationSec != null && <Text style={styles.body}>Duration: {formatDuration(durationSec)}</Text>}

      {session.entries.map((entry) => {
        const exercise = exercises.find((e) => e.id === entry.exerciseId);
        return (
          <Card key={entry.id} style={{ gap: 4 }}>
            <Text style={styles.exerciseName}>{exercise?.name ?? entry.exerciseId}</Text>
            {entry.sets.map((set, i) => (
              <Text key={set.id} style={styles.body}>
                Set {i + 1}: {formatSet(set)}
              </Text>
            ))}
          </Card>
        );
      })}

      <Button title="Delete Workout" variant="danger" onPress={handleDelete} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: spacing.md },
  content: { gap: spacing.md, paddingBottom: spacing.xl },
  body: { color: colors.textMuted, fontSize: 14 },
  notes: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  exerciseName: { color: colors.text, fontSize: 16, fontWeight: "700" },
});
