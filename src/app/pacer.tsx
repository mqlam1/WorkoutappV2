import React, { useCallback, useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, AppState } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useAudioPlayer } from "expo-audio";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Confetti } from "@/components/Confetti";
import { useTimerLayout } from "@/hooks/useTimerLayout";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { HoldToFinishButton } from "@/components/HoldToFinishButton";
import { MusicLinks } from "@/components/MusicLinks";
import { StopWorkoutDialog } from "@/components/StopWorkoutDialog";
import { useKeepAwakeWhile } from "@/hooks/useKeepAwakeWhile";
import { saveSession } from "@/lib/storage";
import { makeId } from "@/lib/id";
import { formatDuration, toDateKey } from "@/lib/format";
import { redesignButtons, redesignColors, useRedesignFonts } from "@/redesign";
import { radius, spacing } from "@/theme";

interface Preset {
  name: string;
  reps: number;
  pace: number;
  note: string;
}

const PRESETS: Preset[] = [
  { name: "First Fifty", reps: 50, pace: 3, note: "1 push-up each rep" },
  { name: "Century Sprint", reps: 100, pace: 3, note: "1 push-up each rep" },
  { name: "Steady Fifty", reps: 50, pace: 4, note: "1 push-up each rep" },
  { name: "Steady Hundred", reps: 100, pace: 4, note: "1 push-up each rep" },
  { name: "Builder 75", reps: 75, pace: 5, note: "Controlled pace" },
  { name: "Pacer 50", reps: 50, pace: 6, note: "Controlled pace" },
  { name: "Endurance 100", reps: 100, pace: 7, note: "Steady grind" },
  { name: "Marathon 150", reps: 150, pace: 8, note: "Long steady grind" },
];
const PACE_OPTIONS = [3, 4, 5, 6, 7, 8];

// Full heights of the two elements that shrink on shorter phones, the rough
// height of everything else on the running screen, and the smallest scale.
const SKETCH_HEIGHT = 220;
const COUNT_SIZE = 170;
const RUNNING_CHROME_HEIGHT = 320;
const MIN_SCALE = 0.45;

type Phase = "setup" | "countdown" | "running" | "paused" | "done";
type AudioPlayerInstance = ReturnType<typeof useAudioPlayer>;

export default function PacerScreen() {
  const insets = useSafeAreaInsets();
  const layout = useTimerLayout();
  const { wide, height: windowHeight } = layout;
  const fonts = useRedesignFonts();

  const [goal, setGoal] = useState(50);
  const [pace, setPace] = useState(3);
  const [phase, setPhase] = useState<Phase>("setup");
  const [countdownN, setCountdownN] = useState(3);
  const [repIndex, setRepIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [doneStats, setDoneStats] = useState<{ reps: number; sec: number } | null>(null);
  const [stopDialogOpen, setStopDialogOpen] = useState(false);

  const [runLabel, setRunLabel] = useState("Custom workout");

  const startTimeRef = useRef(0);
  const repIndexRef = useRef(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pausedAtRef = useRef(0);
  const goalRef = useRef(goal);
  const paceRef = useRef(pace);
  const presetNameRef = useRef<string | null>(null);

  const tickPlayer = useAudioPlayer(require("../../assets/sounds/pacer-tick.wav"));
  const repPlayer = useAudioPlayer(require("../../assets/sounds/pacer-rep.wav"));
  const milestonePlayer = useAudioPlayer(require("../../assets/sounds/pacer-milestone.wav"));
  const donePlayer = useAudioPlayer(require("../../assets/sounds/pacer-done.wav"));
  const cheerPlayer = useAudioPlayer(require("../../assets/sounds/crowd-cheer.mp3"));

  const playSound = useCallback((player: AudioPlayerInstance) => {
    // seekTo() is async; play() must wait for it, or a seek still in flight
    // from the previous rep can race the next one and the beep goes silent.
    player
      .seekTo(0)
      .then(() => player.play())
      .catch(() => {
        // best-effort; a missed beep shouldn't break the pacer
      });
  }, []);

  const buzz = useCallback((style: "light" | "heavy") => {
    if (Platform.OS === "web") return;
    Haptics.impactAsync(style === "heavy" ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(
      () => {}
    );
  }, []);

  const matchingPreset = PRESETS.find((p) => p.reps === goal && p.pace === pace) ?? null;

  const clearTimers = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    timeoutRef.current = null;
    rafRef.current = null;
    countdownIntervalRef.current = null;
  };

  // These four mutually call each other to drive the beep schedule. Plain hoisted function
  // declarations (not useCallback) so each can reference the others regardless of order,
  // and are only ever invoked imperatively from event handlers / timeouts, never as a hook
  // dependency, so no memoized identity is needed.
  function tickFrame() {
    setElapsed((Date.now() - startTimeRef.current) / 1000);
    rafRef.current = requestAnimationFrame(tickFrame);
  }

  function finish() {
    clearTimers();
    const totalSec = Math.round((Date.now() - startTimeRef.current) / 1000);
    playSound(donePlayer);
    playSound(cheerPlayer);
    buzz("heavy");
    setDoneStats({ reps: goalRef.current, sec: totalSec });
    setPhase("done");

    saveSession({
      id: makeId(),
      date: toDateKey(),
      startedAt: startTimeRef.current,
      endedAt: Date.now(),
      entries: [
        {
          id: makeId(),
          exerciseId: "burpee-pacer",
          sets: [{ id: makeId(), reps: goalRef.current, durationSec: totalSec, completedAt: Date.now() }],
        },
      ],
      notes: `Paced: 1 rep every ${paceRef.current}s${presetNameRef.current ? ` · ${presetNameRef.current}` : ""}`,
      updatedAt: Date.now(),
    }).catch(() => {});
  }

  function scheduleNext() {
    // The displayed rep starts on its beep and needs a full interval, including the last one.
    const target = startTimeRef.current + repIndexRef.current * paceRef.current * 1000;
    const delay = Math.max(0, target - Date.now());
    timeoutRef.current = setTimeout(() => {
      if (repIndexRef.current >= goalRef.current) {
        finish();
        return;
      }
      repIndexRef.current += 1;
      setRepIndex(repIndexRef.current);
      const isMilestone = repIndexRef.current % 10 === 0;
      playSound(isMilestone ? milestonePlayer : repPlayer);
      buzz("light");
      scheduleNext();
    }, delay);
  }

  function beginRun() {
    startTimeRef.current = Date.now();
    repIndexRef.current = 1;
    setRepIndex(1);
    setElapsed(0);
    setPhase("running");
    playSound(repPlayer);
    buzz("light");
    scheduleNext();
    rafRef.current = requestAnimationFrame(tickFrame);
  }

  const handleStart = () => {
    goalRef.current = goal;
    paceRef.current = pace;
    presetNameRef.current = matchingPreset ? matchingPreset.name : null;
    setRunLabel(matchingPreset ? matchingPreset.name : "Custom workout");
    setPhase("countdown");
    let n = 3;
    setCountdownN(n);
    playSound(tickPlayer);
    countdownIntervalRef.current = setInterval(() => {
      n -= 1;
      if (n > 0) {
        setCountdownN(n);
        playSound(tickPlayer);
      } else {
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
        beginRun();
      }
    }, 800);
  };

  // Without this, backgrounding the app (phone call, app switch, screen lock)
  // while running leaves the beep schedule's fixed targets in the past, so
  // every rep "due" during the gap fires back-to-back the instant the app
  // resumes. Auto-pausing on background and resuming exactly like a manual
  // Pause/Resume (shifting startTimeRef forward by however long we were away)
  // means no rep is ever silently skipped or replayed.
  const autoPausedRef = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const onAppState = React.useEffectEvent((nextState: string) => {
    if (nextState === "active") {
      if (autoPausedRef.current) {
        autoPausedRef.current = false;
        const pausedFor = Date.now() - pausedAtRef.current;
        startTimeRef.current += pausedFor;
        setPhase("running");
        scheduleNext();
        rafRef.current = requestAnimationFrame(tickFrame);
      }
    } else if (phaseRef.current === "running") {
      clearTimers();
      pausedAtRef.current = Date.now();
      setPhase("paused");
      autoPausedRef.current = true;
    } else if (phaseRef.current === "countdown") {
      // Backgrounding mid-countdown used to leave the untracked interval
      // alive to call beginRun() on a screen the user already left —
      // abort back to setup instead of silently starting a run.
      clearTimers();
      setPhase("setup");
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => onAppState(state));

    return () => sub.remove();
  }, []);

  const handlePause = () => {
    if (phase === "running") {
      clearTimers();
      pausedAtRef.current = Date.now();
      setPhase("paused");
    } else if (phase === "paused") {
      const pausedFor = Date.now() - pausedAtRef.current;
      startTimeRef.current += pausedFor;
      setPhase("running");
      scheduleNext();
      rafRef.current = requestAnimationFrame(tickFrame);
    }
  };

  const handleStop = () => setStopDialogOpen(true);

  const handleDiscardStop = () => {
    clearTimers();
    setStopDialogOpen(false);
    setPhase("setup");
  };

  const handleSaveStopToHistory = () => {
    const totalSec = Math.round((Date.now() - startTimeRef.current) / 1000);
    saveSession({
      id: makeId(),
      date: toDateKey(),
      startedAt: startTimeRef.current,
      endedAt: Date.now(),
      entries: [
        {
          id: makeId(),
          exerciseId: "burpee-pacer",
          sets: [{ id: makeId(), reps: repIndexRef.current, durationSec: totalSec, completedAt: Date.now() }],
        },
      ],
      notes: `Paced: 1 rep every ${paceRef.current}s${
        presetNameRef.current ? ` · ${presetNameRef.current}` : ""
      } (stopped early)`,
      updatedAt: Date.now(),
    }).catch(() => {});
    clearTimers();
    setStopDialogOpen(false);
    setPhase("setup");
  };

  const handleCancelStop = () => setStopDialogOpen(false);

  const handleNew = () => {
    setDoneStats(null);
    setPhase("setup");
  };

  const handleRepeat = () => {
    setDoneStats(null);
    handleStart();
  };

  useEffect(() => clearTimers, []);

  const estimateSec = goal * pace;
  const remainingSec = Math.max(0, goal * pace - elapsed);
  const isActive = phase === "countdown" || phase === "running" || phase === "paused";
  useKeepAwakeWhile(isActive);
  const availableHeight = windowHeight - insets.top - insets.bottom - RUNNING_CHROME_HEIGHT;
  const scale = Math.min(1, Math.max(MIN_SCALE, availableHeight / (SKETCH_HEIGHT + COUNT_SIZE)));
  const countSize = wide ? layout.digits : Math.round(COUNT_SIZE * scale);

  return (
    <>
      <Stack.Screen options={{ headerShown: !isActive, gestureEnabled: !isActive }} />
      {phase === "done" && <Confetti />}
      <View style={[styles.screen, layout.sides, isActive && { paddingTop: insets.top }]}>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, wide && (phase === "running" || phase === "paused") && { flexGrow: 1, paddingVertical: 6 }]}>
      {phase === "setup" && (
        <>
          <Text style={[styles.subtitle, fonts.body]}>Pick a workout, or build your own, then follow the beep.</Text>

          <Card style={styles.card}>
            <Text style={[styles.heading, fonts.display]}>Ready-made workouts</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetScroll}>
              {PRESETS.map((p) => {
                const active = p.reps === goal && p.pace === pace;
                return (
                  <Pressable
                    key={p.name}
                    style={[styles.presetCard, active && styles.presetCardActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      setGoal(p.reps);
                      setPace(p.pace);
                    }}
                  >
                    <Text style={[styles.presetName, fonts.strong]}>{p.name}</Text>
                    <Text style={[styles.presetMeta, fonts.body]}>
                      {p.reps} reps · {p.pace}s/rep
                    </Text>
                    <Text style={[styles.presetNote, fonts.body]}>{p.note}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Card>

          <Card style={styles.card}>
            <Text style={[styles.heading, fonts.display]}>Build your own</Text>
            <View style={styles.row}>
              <Text style={[styles.label, fonts.body]}>Reps goal</Text>
              <View style={styles.stepperRow}>
                <Pressable
                  style={styles.stepperBtn}
                  onPress={() => setGoal((g) => Math.max(1, g - 5))}
                  accessibilityRole="button"
                  accessibilityLabel="Lower rep goal by 5"
                >
                  <Text style={[styles.stepperText, fonts.strong]}>−</Text>
                </Pressable>
                <TextInput
                  style={[styles.goalInput, fonts.strong]}
                  value={String(goal)}
                  keyboardType="number-pad"
                  onChangeText={(v) => {
                    const n = parseInt(v, 10);
                    if (!Number.isNaN(n)) setGoal(Math.max(1, Math.min(500, n)));
                  }}
                />
                <Pressable
                  style={styles.stepperBtn}
                  onPress={() => setGoal((g) => Math.min(500, g + 5))}
                  accessibilityRole="button"
                  accessibilityLabel="Raise rep goal by 5"
                >
                  <Text style={[styles.stepperText, fonts.strong]}>+</Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.row}>
              <Text style={[styles.label, fonts.body]}>Seconds per rep</Text>
              <View style={styles.paceRow}>
                {PACE_OPTIONS.map((sec) => (
                  <Pressable
                    key={sec}
                    style={[styles.paceBtn, pace === sec && styles.paceBtnActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: pace === sec }}
                    onPress={() => setPace(sec)}
                  >
                    <Text style={[styles.paceText, fonts.strong, pace === sec && styles.paceTextActive]}>{sec}s</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.estimateRow}>
              <Text style={[styles.label, fonts.body]}>Estimated time</Text>
              <Text style={[styles.estimateVal, fonts.display]}>{formatDuration(estimateSec)}</Text>
            </View>
          </Card>

          <MusicLinks buttonStyle={styles.musicButton} />
          <Button
            title="Start workout"
            onPress={handleStart}
            style={redesignButtons.primary}
            textStyle={[redesignButtons.primaryText, fonts.strong]}
          />
        </>
      )}

      {phase === "countdown" && (
        <View style={styles.centerWrap}>
          <Text style={[styles.getReady, fonts.display, wide && { fontSize: Math.min(160, windowHeight * 0.4) }]} maxFontSizeMultiplier={1}>
            {countdownN}
          </Text>
          <Text style={[styles.subtitle, fonts.body]}>Get ready…</Text>
        </View>
      )}

      {(phase === "running" || phase === "paused") && (
        <View style={[styles.runningWrap, wide && layout.split, wide && { flexGrow: 1 }]}>
          <Text style={[styles.runLabel, fonts.display, wide && { fontSize: 22 }]}>{phase === "paused" ? "Paused" : runLabel}</Text>
          <ExerciseSketch
            exerciseId="burpee-pacer"
            animate
            size={wide ? layout.panel : Math.round(SKETCH_HEIGHT * scale)}
            playing={phase === "running"}
            pace={pace}
            elapsed={elapsed}
            style={[styles.sketchPanel, { height: Math.round(SKETCH_HEIGHT * scale) }, wide && layout.media]}
          />
          <Text
            style={[styles.repCount, fonts.display, { fontSize: countSize, lineHeight: Math.round(countSize * 1.05) }]}
            maxFontSizeMultiplier={1}
          >
            {repIndex}
          </Text>
          <Text style={[styles.repGoal, fonts.strong]}>
            of {goal}, one rep every {pace}s
          </Text>
          <View style={styles.timeStatsRow}>
            <View style={styles.timeStat}>
              <Text style={[styles.timeVal, fonts.display]}>{formatDuration(Math.round(elapsed))}</Text>
              <Text style={[styles.timeLabel, fonts.body]}>Elapsed</Text>
            </View>
            <View style={styles.timeStat}>
              <Text style={[styles.timeVal, fonts.display]}>{formatDuration(Math.round(remainingSec))}</Text>
              <Text style={[styles.timeLabel, fonts.body]}>Remaining</Text>
            </View>
          </View>
        </View>
      )}

      {phase === "done" && doneStats && (
        <View style={styles.centerWrap}>
          <View style={styles.doneBadge}>
            <Text style={styles.doneBadgeText}>✓</Text>
          </View>
          <Text style={styles.celebrateEmoji}>🎉🥳🎉</Text>
          <Text style={[styles.heading, fonts.display]}>Workout complete</Text>
          <View style={styles.statGrid}>
            <Card style={[styles.card, styles.statBox]}>
              <Text style={[styles.statVal, fonts.display]}>{doneStats.reps}</Text>
              <Text style={[styles.statLabel, fonts.body]}>Reps</Text>
            </Card>
            <Card style={[styles.card, styles.statBox]}>
              <Text style={[styles.statVal, fonts.display]}>{formatDuration(doneStats.sec)}</Text>
              <Text style={[styles.statLabel, fonts.body]}>Time</Text>
            </Card>
            <Card style={[styles.card, styles.statBox]}>
              <Text style={[styles.statVal, fonts.display]}>{pace}s</Text>
              <Text style={[styles.statLabel, fonts.body]}>Pace</Text>
            </Card>
          </View>
          <Text style={[styles.savedNote, fonts.body]}>Saved to your log as a Burpee Pacer set.</Text>
          <View style={styles.row2}>
            <Button
              title="Do it again"
              variant="ghost"
              onPress={handleRepeat}
              style={[redesignButtons.outline, styles.btn]}
              textStyle={[redesignButtons.outlineText, fonts.strong]}
            />
            <Button
              title="New workout"
              onPress={handleNew}
              style={[redesignButtons.primary, styles.btn]}
              textStyle={[redesignButtons.primaryText, fonts.strong]}
            />
          </View>
          <HoldToFinishButton
            title="Hold to Complete"
            onConfirm={() => router.back()}
            style={styles.holdButton}
            fillColor={redesignColors.line}
          />
        </View>
      )}
      </ScrollView>
      {/* Outside the ScrollView so these are always on screen. */}
      {(phase === "running" || phase === "paused") && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <Button
            title={phase === "running" ? "Pause" : "Resume"}
            onPress={handlePause}
            style={[redesignButtons.primary, styles.actionBtn]}
            textStyle={[redesignButtons.primaryText, fonts.strong]}
          />
          <Button
            title="Stop"
            variant="ghost"
            onPress={handleStop}
            style={[redesignButtons.outline, styles.actionBtn]}
            textStyle={[redesignButtons.outlineText, fonts.strong]}
          />
        </View>
      )}
      </View>
      <StopWorkoutDialog
        visible={stopDialogOpen}
        onSaveToHistory={handleSaveStopToHistory}
        onDiscard={handleDiscardStop}
        onCancel={handleCancelStop}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  screenWork: { backgroundColor: redesignColors.yellow },
  scroll: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  card: { backgroundColor: redesignColors.inkDeep, borderColor: redesignColors.line, borderRadius: 16 },
  heading: { color: redesignColors.text, fontSize: 28 },
  subtitle: { color: redesignColors.textMuted, fontSize: 15, lineHeight: 21 },
  label: { color: redesignColors.textMuted, fontSize: 14 },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: redesignColors.yellow,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperText: { color: redesignColors.yellow, fontSize: 24 },
  estimateRow: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: redesignColors.line,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  estimateVal: { color: redesignColors.text, fontSize: 26, fontVariant: ["tabular-nums"] },
  musicButton: { backgroundColor: redesignColors.inkDeep, borderColor: redesignColors.line },
  centerWrap: { alignItems: "center", gap: spacing.sm, paddingTop: spacing.xl },
  runningWrap: { alignItems: "center", gap: spacing.sm },
  sketchPanel: { width: "100%", borderRadius: 20, backgroundColor: redesignColors.paper },
  footer: { flexDirection: "row", gap: spacing.sm, padding: spacing.md },
  actionBtn: { flex: 1, minHeight: 60 },
  actionText: { fontSize: 18 },
  row2: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  btn: { minWidth: 140 },
  doneBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: redesignColors.yellow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  doneBadgeText: { color: redesignColors.ink, fontSize: 28, fontWeight: "800" },
  celebrateEmoji: { fontSize: 32 },
  statGrid: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  statBox: { alignItems: "center", minWidth: 90 },
  statVal: { color: redesignColors.text, fontSize: 26, fontVariant: ["tabular-nums"] },
  statLabel: { color: redesignColors.textMuted, fontSize: 13, marginTop: 2 },
  savedNote: { color: redesignColors.textMuted, fontSize: 13, marginTop: spacing.xs },
  presetScroll: { marginTop: spacing.sm },
  presetCard: {
    minWidth: 150,
    borderWidth: 1,
    borderColor: redesignColors.line,
    backgroundColor: redesignColors.ink,
    borderRadius: radius.md,
    padding: 12,
    marginRight: spacing.sm,
  },
  presetCardActive: { borderColor: redesignColors.yellow, borderWidth: 2 },
  presetName: { color: redesignColors.text, fontSize: 16, marginBottom: 4 },
  presetMeta: { color: redesignColors.textMuted, fontSize: 13 },
  presetNote: { color: redesignColors.textMuted, fontSize: 13, marginTop: 2 },
  row: { marginTop: spacing.md, gap: spacing.xs },
  stepperRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  goalInput: {
    width: 80,
    textAlign: "center",
    color: redesignColors.text,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
    backgroundColor: redesignColors.ink,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: redesignColors.line,
    paddingVertical: 8,
  },
  paceRow: { flexDirection: "row", gap: spacing.xs, flexWrap: "wrap" },
  paceBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: redesignColors.line,
    backgroundColor: redesignColors.ink,
  },
  paceBtnActive: { backgroundColor: redesignColors.yellow, borderColor: redesignColors.yellow },
  paceText: { color: redesignColors.text, fontSize: 15 },
  paceTextActive: { color: redesignColors.ink },
  getReady: { color: redesignColors.yellow, fontSize: 200, fontVariant: ["tabular-nums"] },
  runLabel: { color: redesignColors.text, fontSize: 32, textAlign: "center" },
  repCount: { color: redesignColors.yellow, fontVariant: ["tabular-nums"] },
  repGoal: { color: redesignColors.textMuted, fontSize: 17 },
  timeStatsRow: { flexDirection: "row", gap: spacing.xl },
  timeStat: { alignItems: "center" },
  timeVal: { color: redesignColors.text, fontSize: 28, fontVariant: ["tabular-nums"] },
  timeLabel: { color: redesignColors.textMuted, fontSize: 13 },
  holdButton: {
    marginTop: spacing.md,
    minWidth: 220,
    backgroundColor: redesignColors.ink,
    borderColor: redesignColors.yellow,
  },
});
