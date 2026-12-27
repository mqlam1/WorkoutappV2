import React from "react";
import { View, Text, StyleSheet, Pressable, Modal, ScrollView } from "react-native";
import { router } from "expo-router";
import { Exercise } from "@/types";
import { CATEGORY_LABEL } from "@/lib/exercises";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { useConfirm } from "@/components/ConfirmDialog";
import { colors, radius, spacing, typography } from "@/theme";

interface Props {
  visible: boolean;
  exercises: Exercise[];
  excludeIds?: string[];
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

export function ExercisePicker({ visible, exercises, excludeIds = [], onSelect, onClose }: Props) {
  const { deleteExercise } = useExerciseLibrary();
  const confirm = useConfirm();
  const groups = exercises.reduce<Record<string, Exercise[]>>((acc, ex) => {
    if (excludeIds.includes(ex.id)) return acc;
    acc[ex.category] = acc[ex.category] ?? [];
    acc[ex.category].push(ex);
    return acc;
  }, {});

  const handleDelete = async (ex: Exercise) => {
    const ok = await confirm({
      title: `Delete "${ex.name}"?`,
      message: "This can't be undone. Past sets that used it will still show in your history.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (ok) await deleteExercise(ex.id);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={typography.heading}>Add Exercise</Text>
            <Pressable onPress={onClose}>
              <Text style={styles.close}>Close</Text>
            </Pressable>
          </View>
          <ScrollView>
            {Object.entries(groups).map(([category, list]) => (
              <View key={category} style={styles.group}>
                <Text style={styles.groupLabel}>{CATEGORY_LABEL[category as Exercise["category"]]}</Text>
                {list.map((ex) => (
                  <Pressable key={ex.id} style={styles.item} onPress={() => onSelect(ex)}>
                    <Text style={[styles.itemText, ex.custom && styles.itemTextCustom]}>{ex.name}</Text>
                    {ex.custom && (
                      <Pressable hitSlop={8} onPress={() => handleDelete(ex)}>
                        <Text style={styles.deleteText}>Delete</Text>
                      </Pressable>
                    )}
                  </Pressable>
                ))}
              </View>
            ))}
            <Pressable
              style={styles.newExercise}
              onPress={() => {
                onClose();
                router.push("/new-exercise");
              }}
            >
              <Text style={styles.newExerciseText}>+ Create custom exercise</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.bgElevated,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.md,
    maxHeight: "80%",
  },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: spacing.sm },
  close: { color: colors.primary, fontWeight: "700" },
  group: { marginBottom: spacing.md },
  groupLabel: { color: colors.textMuted, fontSize: 13, fontWeight: "700", marginBottom: spacing.xs, textTransform: "uppercase" },
  item: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemText: { color: colors.text, fontSize: 16 },
  itemTextCustom: { color: colors.success },
  deleteText: { color: colors.textMuted, fontSize: 13 },
  newExercise: { paddingVertical: 16, alignItems: "center" },
  newExerciseText: { color: colors.primary, fontWeight: "700" },
});
