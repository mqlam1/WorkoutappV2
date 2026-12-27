import React, { useState } from "react";
import { View, Text, TextInput, StyleSheet, Pressable } from "react-native";
import { Exercise, SetEntry } from "@/types";
import { colors, radius, spacing } from "@/theme";

interface Props {
  exercise: Exercise;
  onAddSet: (set: Omit<SetEntry, "id" | "completedAt">) => void;
}

export function SetInputRow({ exercise, onAddSet }: Props) {
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  const [minutes, setMinutes] = useState("");
  const [seconds, setSeconds] = useState("");
  const [rounds, setRounds] = useState("");

  const hasField = (f: string) => exercise.fields.includes(f as any);

  const handleAdd = () => {
    const durationSec =
      hasField("duration") && (minutes || seconds)
        ? (parseInt(minutes || "0", 10) || 0) * 60 + (parseInt(seconds || "0", 10) || 0)
        : undefined;
    const set: Omit<SetEntry, "id" | "completedAt"> = {
      reps: hasField("reps") && reps ? parseInt(reps, 10) : undefined,
      weightKg: hasField("weight") && weight ? parseFloat(weight) : undefined,
      durationSec,
      rounds: hasField("rounds") && rounds ? parseInt(rounds, 10) : undefined,
    };
    const isEmpty = Object.values(set).every((v) => v === undefined);
    if (isEmpty) return;
    onAddSet(set);
    setReps("");
    setWeight("");
    setMinutes("");
    setSeconds("");
    setRounds("");
  };

  return (
    <View style={styles.row}>
      {hasField("reps") && (
        <Field label="Reps" value={reps} onChangeText={setReps} keyboardType="number-pad" width={64} />
      )}
      {hasField("weight") && (
        <Field label="kg" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" width={64} />
      )}
      {hasField("duration") && (
        <>
          <Field label="min" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" width={52} />
          <Field label="sec" value={seconds} onChangeText={setSeconds} keyboardType="number-pad" width={52} />
        </>
      )}
      {hasField("rounds") && (
        <Field label="rounds" value={rounds} onChangeText={setRounds} keyboardType="number-pad" width={64} />
      )}
      <Pressable style={styles.addBtn} onPress={handleAdd}>
        <Text style={styles.addBtnText}>Add</Text>
      </Pressable>
    </View>
  );
}

function Field({
  label,
  value,
  onChangeText,
  keyboardType,
  width,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType: "number-pad" | "decimal-pad";
  width: number;
}) {
  return (
    <View style={{ width }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder="0"
        placeholderTextColor={colors.placeholder}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-end", flexWrap: "wrap" },
  fieldLabel: { color: colors.textMuted, fontSize: 13, marginBottom: 2 },
  input: {
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
    color: colors.text,
    fontSize: 15,
  },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
  },
  addBtnText: { color: colors.text, fontWeight: "700" },
});
