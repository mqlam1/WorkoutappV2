import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { Modal, View, Text, StyleSheet, Pressable } from "react-native";
import { colors, radius, spacing, typography } from "@/theme";

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

// RN's Alert.alert doesn't reliably render on web (react-native-web has no
// built-in modal dialog, and window.confirm is blocked inside sandboxed
// preview iframes), so critical confirmations use this in-app modal instead,
// which behaves identically on iOS and web.
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((value: boolean) => void) | undefined>(undefined);

  const confirm = useCallback<ConfirmFn>((opts) => {
    setOptions(opts);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const respond = (value: boolean) => {
    setOptions(null);
    resolver.current?.(value);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal visible={!!options} transparent animationType="fade" onRequestClose={() => respond(false)}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <Text style={typography.heading}>{options?.title}</Text>
            {options?.message ? <Text style={styles.message}>{options.message}</Text> : null}
            <View style={styles.row}>
              <Pressable
                style={[styles.btn, styles.cancelBtn]}
                onPress={() => respond(false)}
                accessibilityRole="button"
              >
                <Text style={styles.btnText}>{options?.cancelLabel ?? "Cancel"}</Text>
              </Pressable>
              <Pressable
                style={[styles.btn, options?.destructive ? styles.destructiveBtn : styles.confirmBtn]}
                onPress={() => respond(true)}
                accessibilityRole="button"
              >
                <Text style={[styles.btnText, !options?.destructive && { color: colors.bg }]}>{options?.confirmLabel ?? "Confirm"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within ConfirmProvider");
  return ctx;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: spacing.lg },
  card: {
    backgroundColor: colors.bgElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    width: "100%",
    maxWidth: 360,
  },
  message: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  btn: { flex: 1, paddingVertical: 12, borderRadius: radius.md, alignItems: "center" },
  cancelBtn: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  confirmBtn: { backgroundColor: colors.primary },
  destructiveBtn: { backgroundColor: "#7A2E22" },
  btnText: { color: colors.text, fontWeight: "700" },
});
