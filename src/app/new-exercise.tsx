import React, { useState } from "react";
import { View, Text, StyleSheet, TextInput, Pressable } from "react-native";
import { router } from "expo-router";
import { Button } from "@/components/Button";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { CATEGORY_LABEL } from "@/lib/exercises";
import { ExerciseCategory, ExerciseField } from "@/types";
import { colors, radius, spacing, typography } from "@/theme";

const CATEGORIES = Object.keys(CATEGORY_LABEL) as ExerciseCategory[];
const FIELDS: { key: ExerciseField; label: string }[] = [
  { key: "reps", label: "Reps" },
  { key: "weight", label: "Weight" },
  { key: "duration", label: "Duration" },
  { key: "rounds", label: "Rounds" },
];

export default function NewExerciseScreen() {
  const { createExercise } = useExerciseLibrary();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ExerciseCategory>("bodyweight");
  const [fields, setFields] = useState<ExerciseField[]>(["reps"]);
  const [error, setError] = useState<string | null>(null);

  const toggleField = (f: ExerciseField) => {
    setFields((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError("Give the exercise a name.");
      return;
    }
    if (fields.length === 0) {
      setError("Choose at least one field to log (reps, weight, duration, or rounds).");
      return;
    }
    await createExercise({ name: name.trim(), category, fields });
    router.back();
  };

  return (
    <View style={styles.screen}>
      <Text style={typography.heading}>Exercise name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Plank"
        placeholderTextColor={colors.placeholder}
      />

      <Text style={[typography.heading, styles.sectionGap]}>Category</Text>
      <View style={styles.chipRow}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c}
            style={[styles.chip, category === c && styles.chipActive]}
            onPress={() => setCategory(c)}
            accessibilityRole="button"
            accessibilityState={{ selected: category === c }}
          >
            <Text style={styles.chipText}>{CATEGORY_LABEL[c]}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[typography.heading, styles.sectionGap]}>Log with</Text>
      <View style={styles.chipRow}>
        {FIELDS.map((f) => (
          <Pressable
            key={f.key}
            style={[styles.chip, fields.includes(f.key) && styles.chipActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: fields.includes(f.key) }}
            onPress={() => toggleField(f.key)}
          >
            <Text style={styles.chipText}>{f.label}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Save Exercise" onPress={handleSave} style={styles.sectionGap} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: spacing.md, gap: spacing.sm },
  sectionGap: { marginTop: spacing.md },
  input: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    color: colors.text,
    fontSize: 16,
  },
  chipRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primaryMuted, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: "600" },
  error: { color: colors.warning, fontSize: 13, marginTop: spacing.md },
});
