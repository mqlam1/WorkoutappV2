import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, AppState, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack } from "expo-router";
import * as Haptics from "expo-haptics";
import { StatusBar } from "expo-status-bar";
import { useAudioPlayer } from "expo-audio";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Confetti } from "@/components/Confetti";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { MusicLinks } from "@/components/MusicLinks";
import { StopWorkoutDialog } from "@/components/StopWorkoutDialog";
import { useKeepAwakeWhile } from "@/hooks/useKeepAwakeWhile";
import { saveSession } from "@/lib/storage";
import { makeId } from "@/lib/id";
import { formatDuration, toDateKey } from "@/lib/format";
import { redesignButtons, redesignColors, useRedesignFonts } from "@/redesign";
import { radius, spacing } from "@/theme";

const GET_READY_SEC = 20;
const WORK_SEC = 180;
const REST_SEC = 60;
const DEFAULT_ROUNDS = 5;

// Full heights of the two elements that shrink on shorter phones, the rough
// height of everything else on the running screen, and the smallest scale.
const SKETCH_HEIGHT = 250;
const COUNTDOWN_SIZE = 180;
const RUNNING_CHROME_HEIGHT = 240;
const MIN_SCALE = 0.5;

type Phase = "setup" | "running" | "paused" | "done";
type Segment = "ready" | "work" | "rest";
type AudioPlayerInstance = ReturnType<typeof useAudioPlayer>;

function buzz(style: "light" | "heavy") {
  if (Platform.OS === "web") return;
  Haptics.impactAsync(style === "heavy" ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(
    () => {}
  );
}

export default function ShadowBoxingScreen() {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const fonts = useRedesignFonts();

  const [rounds, setRounds] = useState(DEFAULT_ROUNDS);
  const [phase, setPhase] = useState<Phase>("setup");
  const [round, setRound] = useState(1);
  const [segment, setSegment] = useState<Segment>("ready");
  const [secondsLeft, setSecondsLeft] = useState(GET_READY_SEC);
  const [doneStats, setDoneStats] = useState<{ rounds: number; sec: number } | null>(null);
  const [stopDialogOpen, setStopDialogOpen] = useState(false);

  const roundsRef = useRef(rounds);
  const roundRef = useRef(1);
  const segmentRef = useRef<Segment>("ready");
  const secondsLeftRef = useRef(GET_READY_SEC);
  const startedAtRef = useRef(0);
  const pausedAtRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const bellPlayer = useAudioPlayer(require("../../assets/sounds/bell.wav"));
  const cheerPlayer = useAudioPlayer(require("../../assets/sounds/crowd-cheer.mp3"));

  function playSound(player: AudioPlayerInstance) {
    // seekTo() is async; play() must wait for it, or a seek still in flight
    // from the previous cue can race the next one and the sound goes silent.
    player
      .seekTo(0)
      .then(() => player.play())
      .catch(() => {
        // best-effort; a missed cue shouldn't break the workout
      });
  }

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  function startSegment(nextRound: number, nextSegment: Segment) {
    roundRef.current = nextRound;
    segmentRef.current = nextSegment;
    const dur = nextSegment === "ready" ? GET_READY_SEC : nextSegment === "work" ? WORK_SEC : REST_SEC;
    secondsLeftRef.current = dur;
    setRound(nextRound);
    setSegment(nextSegment);
    setSecondsLeft(dur);

    if (nextSegment === "work") {
      playSound(bellPlayer);
      setTimeout(() => playSound(bellPlayer), 400);
      buzz("heavy");
    } else if (nextSegment === "rest") {
      playSound(bellPlayer);
      buzz("light");
    }
  }

  function finish() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    buzz("heavy");
    playSound(cheerPlayer);
    const totalSec = roundsRef.current * WORK_SEC;
    setDoneStats({ rounds: roundsRef.current, sec: totalSec });
    setPhase("done");

    saveSession({
      id: makeId(),
      date: toDateKey(),
      startedAt: startedAtRef.current,
      endedAt: Date.now(),
      entries: [
        {
          id: makeId(),
          exerciseId: "shadow-boxing",
          sets: [{ id: makeId(), durationSec: totalSec, rounds: roundsRef.current, completedAt: Date.now() }],
        },
      ],
      notes: `${roundsRef.current} rounds · ${WORK_SEC / 60}min work / ${REST_SEC / 60}min rest`,
      updatedAt: Date.now(),
    }).catch(() => {});
  }

  function advance() {
    const r = roundRef.current;
    const seg = segmentRef.current;
    if (seg === "ready") {
      startSegment(1, "work");
    } else if (seg === "work") {
      startSegment(r, "rest");
    } else if (r >= roundsRef.current) {
      finish();
    } else {
      startSegment(r + 1, "work");
    }
  }

  function tick() {
    secondsLeftRef.current -= 1;
    setSecondsLeft(secondsLeftRef.current);
    if (secondsLeftRef.current <= 0) advance();
  }

  function handleStart() {
    roundsRef.current = rounds;
    startedAtRef.current = Date.now();
    setPhase("running");
    startSegment(1, "ready");
    intervalRef.current = setInterval(tick, 1000);
  }

  function handlePause() {
    if (phase === "running") {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
      pausedAtRef.current = Date.now();
      setPhase("paused");
    } else if (phase === "paused") {
      // Shift startedAtRef forward by the paused span so a later early-stop
      // save (wall-clock based) doesn't count time spent paused as work.
      startedAtRef.current += Date.now() - pausedAtRef.current;
      setPhase("running");
      intervalRef.current = setInterval(tick, 1000);
    }
  }

  // Without this, backgrounding the app (phone call, app switch, screen
  // lock) leaves the interval either frozen or replaying every missed
  // tick/cue in a burst once it resumes. Pausing on background and
  // resuming on foreground — with no catch-up — means no round is ever
  // silently skipped or replayed, and no sound queue builds up.
  const phaseRef = useRef(phase);
  useEffect(() => { phaseRef.current = phase; }, [phase]);
  const autoPausedRef = useRef(false);

  const onAppState = React.useEffectEvent((nextState: string) => {
    if (nextState === "active") {
      if (autoPausedRef.current) {
        autoPausedRef.current = false;
        startedAtRef.current += Date.now() - pausedAtRef.current;
        if (phaseRef.current === "paused") {
          setPhase("running");
          intervalRef.current = setInterval(tick, 1000);
        }
      }
    } else if (phaseRef.current === "running") {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
      pausedAtRef.current = Date.now();
      setPhase("paused");
      autoPausedRef.current = true;
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => onAppState(state));

    return () => sub.remove();
  }, []);

  function handleStop() {
    setStopDialogOpen(true);
  }

  function handleDiscardStop() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setStopDialogOpen(false);
    setPhase("setup");
  }

  function handleSaveStopToHistory() {
    const seg = segmentRef.current;
    const r = roundRef.current;
    const completedRounds = seg === "ready" ? 0 : seg === "rest" ? r : r - 1;

    if (completedRounds > 0) {
      // Use the real elapsed time at the moment they stopped, not an idealized
      // completedRounds * WORK_SEC estimate (which ignores rest periods and the
      // in-progress segment).
      const totalSec = Math.round((Date.now() - startedAtRef.current) / 1000);
      saveSession({
        id: makeId(),
        date: toDateKey(),
        startedAt: startedAtRef.current,
        endedAt: Date.now(),
        entries: [
          {
            id: makeId(),
            exerciseId: "shadow-boxing",
            sets: [{ id: makeId(), durationSec: totalSec, rounds: completedRounds, completedAt: Date.now() }],
          },
        ],
        notes: `${completedRounds} rounds · ${WORK_SEC / 60}min work / ${REST_SEC / 60}min rest (stopped early)`,
        updatedAt: Date.now(),
      }).catch(() => {});
    }

    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setStopDialogOpen(false);
    setPhase("setup");
  }

  function handleCancelStop() {
    setStopDialogOpen(false);
  }

  function handleNew() {
    setDoneStats(null);
    setPhase("setup");
  }

  function handleRepeat() {
    setDoneStats(null);
    handleStart();
  }

  const estimateSec = GET_READY_SEC + rounds * WORK_SEC + Math.max(0, rounds - 1) * REST_SEC;
  const segmentLabel = segment === "ready" ? "Get ready" : segment === "work" ? "Work" : "Rest";
  const isActive = phase === "running" || phase === "paused";
  useKeepAwakeWhile(isActive);
  const isWork = isActive && segment === "work";
  const foreground = isWork ? redesignColors.ink : redesignColors.text;
  const availableHeight = windowHeight - insets.top - insets.bottom - RUNNING_CHROME_HEIGHT;
  const scale = Math.min(1, Math.max(MIN_SCALE, availableHeight / (SKETCH_HEIGHT + COUNTDOWN_SIZE)));
  const countdownSize = Math.round(COUNTDOWN_SIZE * scale);

  return (
    <>
      <Stack.Screen options={{ headerShown: !isActive, gestureEnabled: !isActive }} />
      {/* The work screen is yellow, which needs dark status bar text. */}
      {isWork && <StatusBar style="dark" />}
      {phase === "done" && <Confetti />}
      <View style={[styles.screen, isWork && styles.screenWork, isActive && { paddingTop: insets.top }]}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      {phase === "setup" && (
        <>
          <Text style={[styles.subtitle, fonts.body]}>
            {GET_READY_SEC}s get-ready, then {WORK_SEC / 60} min work / {REST_SEC / 60} min rest per round. Pick how
            many rounds, then start.
          </Text>

          <Card style={styles.card}>
            <Text style={[styles.heading, fonts.display]}>Rounds</Text>
            <View style={styles.stepperRow}>
              <Pressable
                style={styles.stepperBtn}
                onPress={() => setRounds((r) => Math.max(1, r - 1))}
                accessibilityRole="button"
                accessibilityLabel="Fewer rounds"
              >
                <Text style={[styles.stepperText, fonts.strong]}>−</Text>
              </Pressable>
              <Text style={[styles.roundsValue, fonts.display]}>{rounds}</Text>
              <Pressable
                style={styles.stepperBtn}
                onPress={() => setRounds((r) => Math.min(20, r + 1))}
                accessibilityRole="button"
                accessibilityLabel="More rounds"
              >
                <Text style={[styles.stepperText, fonts.strong]}>+</Text>
              </Pressable>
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

      {isActive && (
        <View style={styles.runningWrap}>
          <Text style={[styles.roundLabel, fonts.strong, { color: foreground }]}>
            {segment === "ready" ? "Shadow boxing" : `Round ${round} of ${rounds}`}
          </Text>
          <Text style={[styles.segmentLabel, fonts.display, { color: foreground }]}>
            {phase === "paused" ? "Paused" : segmentLabel}
          </Text>
          {segment === "work" && (
            <ExerciseSketch
              exerciseId="shadow-boxing"
              style={[styles.sketchPanel, { height: Math.round(SKETCH_HEIGHT * scale) }]}
            />
          )}
          <Text
            style={[
              styles.countdown,
              fonts.display,
              {
                fontSize: countdownSize,
                lineHeight: Math.round(countdownSize * 1.05),
                color: isWork ? redesignColors.ink : redesignColors.yellow,
              },
            ]}
            maxFontSizeMultiplier={1}
          >
            {formatDuration(secondsLeft)}
          </Text>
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
              <Text style={[styles.statVal, fonts.display]}>{doneStats.rounds}</Text>
              <Text style={[styles.statLabel, fonts.body]}>Rounds</Text>
            </Card>
            <Card style={[styles.card, styles.statBox]}>
              <Text style={[styles.statVal, fonts.display]}>{formatDuration(doneStats.sec)}</Text>
              <Text style={[styles.statLabel, fonts.body]}>Work time</Text>
            </Card>
          </View>
          <Text style={[styles.savedNote, fonts.body]}>Saved to your log as a Shadow Boxing set.</Text>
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
        </View>
      )}
      </ScrollView>
      {/* Outside the ScrollView so these are always on screen. */}
      {isActive && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <Button
            title={phase === "running" ? "Pause" : "Resume"}
            onPress={handlePause}
            style={[styles.actionBtn, { backgroundColor: isWork ? redesignColors.ink : redesignColors.yellow }]}
            textStyle={[styles.actionText, fonts.strong, { color: isWork ? redesignColors.text : redesignColors.ink }]}
          />
          <Button
            title="Stop"
            variant="ghost"
            onPress={handleStop}
            style={[styles.actionBtn, styles.outlineBtn, { borderColor: foreground }]}
            textStyle={[styles.actionText, fonts.strong, { color: foreground }]}
          />
        </View>
      )}
      </View>
      <StopWorkoutDialog
        visible={stopDialogOpen}
        message="Save the rounds you've completed so far to history, or discard this workout entirely."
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
  stepperRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.md, marginTop: spacing.sm },
  roundsValue: { color: redesignColors.text, fontSize: 44, minWidth: 60, textAlign: "center" },
  roundLabel: { fontSize: 16 },
  segmentLabel: { fontSize: 42 },
  countdown: { fontVariant: ["tabular-nums"], textAlign: "center" },
  outlineBtn: { borderWidth: 2 },
});
