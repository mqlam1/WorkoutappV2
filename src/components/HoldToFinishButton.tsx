import React, { useCallback, useRef, useState } from "react";
import { Animated, Pressable, StyleProp, StyleSheet, Text, ViewStyle } from "react-native";
import { colors, radius, spacing } from "@/theme";

interface Props {
  title?: string;
  holdingTitle?: string;
  holdMs?: number;
  onConfirm: () => void;
  style?: StyleProp<ViewStyle>;
  fillColor?: string;
}

// A press-and-hold confirm button (instead of a plain tap) for actions that
// end a workout for good, so a stray tap can't dismiss the completion screen
// before the session is actually finished and saved.
export function HoldToFinishButton({
  title = "Hold to Finish",
  holdingTitle = "Keep holding…",
  holdMs = 1200,
  onConfirm,
  style,
  fillColor = colors.primary,
}: Props) {
  const [progress] = useState(() => new Animated.Value(0));
  const animRef = useRef<Animated.CompositeAnimation | null>(null);
  // The confirm fires off this timer, not the progress animation's completion
  // callback — the animation is cosmetic only. Animated.timing runs on
  // requestAnimationFrame, which the OS/browser can throttle or pause (e.g. a
  // backgrounded tab/app), so tying the actual confirm to it can silently
  // swallow a genuine hold. setTimeout is the reliable source of truth.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holding, setHolding] = useState(false);

  const handlePressIn = useCallback(() => {
    setHolding(true);
    progress.setValue(0);
    animRef.current = Animated.timing(progress, { toValue: 1, duration: holdMs, useNativeDriver: false });
    animRef.current.start();
    timerRef.current = setTimeout(onConfirm, holdMs);
  }, [holdMs, onConfirm, progress]);

  const handlePressOut = useCallback(() => {
    setHolding(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    animRef.current?.stop();
    Animated.timing(progress, { toValue: 0, duration: 150, useNativeDriver: false }).start();
  }, [progress]);

  const fillWidth = progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] });

  return (
    <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut} style={[styles.base, style]}>
      <Animated.View style={[styles.fill, { width: fillWidth, backgroundColor: fillColor }]} />
      <Text style={styles.text}>{holding ? holdingTitle : title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: 14,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0 },
  text: { color: colors.text, fontSize: 16, fontWeight: "700" },
});
