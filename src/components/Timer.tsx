import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Platform, AppState } from "react-native";
import * as Haptics from "expo-haptics";
import { Button } from "@/components/Button";
import { useKeepAwakeWhile } from "@/hooks/useKeepAwakeWhile";
import { colors, spacing } from "@/theme";

function vibrate() {
  if (Platform.OS === "web") return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

function tick() {
  if (Platform.OS === "web") return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

function format(totalSeconds: number) {
  const m = Math.floor(Math.abs(totalSeconds) / 60);
  const s = Math.abs(totalSeconds) % 60;
  const sign = totalSeconds < 0 ? "+" : "";
  return `${sign}${m}:${s.toString().padStart(2, "0")}`;
}

interface CountdownProps {
  seconds: number;
  onComplete?: () => void;
  label?: string;
  // Bump this (e.g. a counter) to (re)start the countdown from the outside —
  // used to auto-start a rest timer right after a set is logged.
  restartSignal?: number;
}

export function Countdown({ seconds, onComplete, label, restartSignal }: CountdownProps) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const firedRef = useRef(false);
  const [previous, setPrevious] = useState({ seconds, restartSignal });
  // Released at zero — the countdown keeps counting overtime until paused,
  // which shouldn't hold the screen on indefinitely.
  useKeepAwakeWhile(running && remaining > 0);

  // A new duration resets the clock. Only a changed signal starts it.
  const restart = restartSignal != null && previous.restartSignal !== restartSignal;
  if (previous.seconds !== seconds || previous.restartSignal !== restartSignal) {
    setPrevious({ seconds, restartSignal });
    if (previous.seconds !== seconds || restart) setRemaining(seconds);
    if (restart) setRunning(true);
  }
  useEffect(() => {
    firedRef.current = false;
  }, [seconds, restartSignal]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setRemaining((r) => {
          const next = r - 1;
          if (next <= 3 && next > 0) tick();
          if (next <= 0 && !firedRef.current) {
            firedRef.current = true;
            vibrate();
            onComplete?.();
          }
          return next;
        });
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  // Without this, backgrounding the app while the rest timer runs leaves the
  // interval either frozen or replaying missed ticks in a burst on resume —
  // same class of bug fixed on the three workout timers. Pause on background,
  // resume on foreground, no catch-up.
  const runningRef = useRef(running);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);
  const autoPausedRef = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        if (autoPausedRef.current) {
          autoPausedRef.current = false;
          setRunning(true);
        }
      } else if (runningRef.current) {
        setRunning(false);
        autoPausedRef.current = true;
      }
    });
    return () => sub.remove();
  }, []);

  const reset = () => {
    setRunning(false);
    setRemaining(seconds);
    firedRef.current = false;
  };

  const handlePrimaryPress = () => {
    if (remaining <= 0) {
      setRemaining(seconds);
      firedRef.current = false;
      setRunning(true);
    } else {
      setRunning((r) => !r);
    }
  };

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Text style={[styles.time, remaining <= 0 && styles.timeDone]}>{format(remaining)}</Text>
      <View style={styles.row}>
        <Button
          title={running ? "Pause" : remaining <= 0 ? "Restart" : "Start"}
          onPress={handlePrimaryPress}
          style={styles.btn}
        />
        <Button title="Reset" variant="secondary" onPress={reset} style={styles.btn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: spacing.md },
  label: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
  time: { color: colors.text, fontSize: 56, fontWeight: "800", fontVariant: ["tabular-nums"] },
  timeDone: { color: colors.primary },
  row: { flexDirection: "row", gap: spacing.sm },
  btn: { minWidth: 120 },
});
