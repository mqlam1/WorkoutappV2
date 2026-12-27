import React from "react";
import { Modal, View, Text, StyleSheet } from "react-native";
import { Button } from "@/components/Button";
import { redesignButtons, redesignColors, useRedesignFonts } from "@/redesign";
import { radius, spacing } from "@/theme";

interface Props {
  visible: boolean;
  message?: string;
  onSaveToHistory: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

// A 3-way variant of ConfirmDialog, specific to stopping an in-progress
// timed workout (Burpee Pacer / Shadow Boxing): unlike a plain confirm,
// stopping early can still have real progress worth keeping.
export function StopWorkoutDialog({ visible, message, onSaveToHistory, onDiscard, onCancel }: Props) {
  const fonts = useRedesignFonts();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={[styles.title, fonts.display]}>Stop workout?</Text>
          <Text style={[styles.message, fonts.body]}>
            {message ?? "Save your progress so far to history, or discard this workout entirely."}
          </Text>
          <View style={styles.buttons}>
            <Button
              title="Save to history"
              onPress={onSaveToHistory}
              style={redesignButtons.primary}
              textStyle={[redesignButtons.primaryText, fonts.strong]}
            />
            <Button title="Discard" variant="danger" onPress={onDiscard} textStyle={fonts.strong} />
            <Button
              title="Cancel"
              variant="ghost"
              onPress={onCancel}
              style={redesignButtons.outline}
              textStyle={[redesignButtons.outlineText, fonts.strong]}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  card: {
    backgroundColor: redesignColors.ink,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: redesignColors.line,
    padding: spacing.lg,
    gap: spacing.sm,
    width: "100%",
    maxWidth: 360,
  },
  title: { color: redesignColors.text, fontSize: 30 },
  message: { color: redesignColors.textMuted, fontSize: 15, lineHeight: 21 },
  buttons: { gap: spacing.sm, marginTop: spacing.sm },
});
