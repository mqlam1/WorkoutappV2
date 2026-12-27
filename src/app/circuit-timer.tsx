import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Animated, Platform, AppState } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { useAudioPlayer } from "expo-audio";
import { StatusBar } from "expo-status-bar";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Confetti } from "@/components/Confetti";
import { useTimerLayout } from "@/hooks/useTimerLayout";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { HoldToFinishButton } from "@/components/HoldToFinishButton";
import { StopWorkoutDialog } from "@/components/StopWorkoutDialog";
import { useKeepAwakeWhile } from "@/hooks/useKeepAwakeWhile";
import { useActiveWorkout } from "@/store/activeWorkout";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { formatDuration } from "@/lib/format";
import { getMaleVoiceId } from "@/lib/voice";
import { spacing } from "@/theme";
import { redesignColors, useRedesignFonts } from "@/redesign";

type Phase = "setup" | "ready" | "running" | "done";
type Segment = "warmup" | "work" | "rest" | "roundRest";
type AudioPlayerInstance = ReturnType<typeof useAudioPlayer>;

const DEFAULTS = { workSec: 45, restSec: 20, roundRestSec: 60, rounds: 4, warmupSec: 0 };
const READY_SECONDS = 10;

// Full heights of the two elements that shrink on shorter phones.
const SKETCH_HEIGHT = 220;
const COUNTDOWN_SIZE = 232;
// Approximate height of everything else on the running screen (labels,
// spacing, and the Pause/Skip footer), excluding safe-area insets.
const RUNNING_CHROME_HEIGHT = 300;
// Below this the countdown gets hard to read from a distance, so very short
// screens scroll instead of shrinking further.
const MIN_SCALE = 0.5;

function speak(text: string) {
  getMaleVoiceId()
    .then((voice) => {
      // useApplicationAudioSession: false — otherwise speech rides on our own
      // shared audio session, which the beep/bell sounds (expo-audio) leave
      // idle again right after each one finishes playing; the next queued
      // utterance then has nothing active to play through and goes silent.
      Speech.speak(text, { rate: 1.0, useApplicationAudioSession: false, voice });
    })
    .catch(() => {
      // best-effort; a missed announcement shouldn't break the timer
    });
}

function buzz(style: "light" | "heavy") {
  if (Platform.OS === "web") return;
  Haptics.impactAsync(style === "heavy" ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(
    () => {}
  );
}

export default function CircuitTimerScreen() {
  const { session, circuit: activeCircuit, addSetToEntry, cancelWorkout, finishWorkout } = useActiveWorkout();
  const workSec = activeCircuit?.workSec ?? DEFAULTS.workSec;
  const restSec = activeCircuit?.restSec ?? DEFAULTS.restSec;
  const roundRestSec = activeCircuit?.roundRestSec ?? DEFAULTS.roundRestSec;
  const rounds = activeCircuit?.rounds ?? DEFAULTS.rounds;
  const warmupSec = activeCircuit?.warmupSec ?? DEFAULTS.warmupSec;

  const { exercises } = useExerciseLibrary();
  const insets = useSafeAreaInsets();
  const layout = useTimerLayout();
  const { wide, height: windowHeight } = layout;
  const availableHeight = windowHeight - insets.top - insets.bottom - RUNNING_CHROME_HEIGHT;
  const scale = Math.min(1, Math.max(MIN_SCALE, availableHeight / (SKETCH_HEIGHT + COUNTDOWN_SIZE)));
  const sketchHeight = wide ? layout.panel : Math.round(SKETCH_HEIGHT * scale);
  const countdownSize = wide ? layout.digits : Math.round(COUNTDOWN_SIZE * scale);
  const fonts = useRedesignFonts();
  const [stopDialogOpen, setStopDialogOpen] = useState(false);

  const entries = session?.entries ?? [];

  // Plan starts set session.notes to "<plan name> · <day name>" (e.g.
  // "Foundations · Day 1"); pull just the day's own name out of it rather
  // than trusting the active-program day index, since starting a day
  // straight from the plan list doesn't always update that index.
  const dayLabel = (() => {
    const notes = session?.notes;
    if (!notes) return "Circuit Timer";
    const parts = notes.split(" · ");
    return parts[parts.length - 1];
  })();

  const bellPlayer = useAudioPlayer(require("../../assets/sounds/bell.wav"));
  const beepPlayer = useAudioPlayer(require("../../assets/sounds/beep.wav"));
  const cheerPlayer = useAudioPlayer(require("../../assets/sounds/crowd-cheer.mp3"));

  function playSound(player: AudioPlayerInstance) {
    // seekTo() is async; play() must wait for it, or a seek still in flight
    // from the previous cue can race the next one and the sound goes silent.
    player
      .seekTo(0)
      .then(() => player.play())
      .catch(() => {
        // best-effort; a missed cue shouldn't break the timer
      });
  }

  const [phase, setPhase] = useState<Phase>("setup");
  const [round, setRound] = useState(1);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [segment, setSegment] = useState<Segment>("work");
  const [secondsLeft, setSecondsLeft] = useState(workSec);
  const [totalElapsed, setTotalElapsed] = useState(0);
  const [readySecondsLeft, setReadySecondsLeft] = useState(READY_SECONDS);
  useKeepAwakeWhile(phase === "ready" || phase === "running");

  const roundRef = useRef(1);
  const exerciseIndexRef = useRef(0);
  const segmentRef = useRef<Segment>("work");
  const secondsLeftRef = useRef(workSec);
  const totalElapsedRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const readySecondsLeftRef = useRef(READY_SECONDS);

  const [blinkAnim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (phase !== "running" || segment !== "roundRest") {
      blinkAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blinkAnim, { toValue: 0.2, duration: 400, useNativeDriver: true }),
        Animated.timing(blinkAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [phase, segment, blinkAnim]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // Without this, backgrounding the app (phone call, app switch, screen
  // lock) leaves the interval either frozen or replaying every missed
  // tick/cue in a burst once it resumes. Pausing on background and
  // resuming on foreground — with no catch-up — means no segment is ever
  // silently skipped or replayed, and no sound queue builds up.
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;
  const stopDialogOpenRef = useRef(stopDialogOpen);
  stopDialogOpenRef.current = stopDialogOpen;
  const autoPausedRef = useRef(false);

  const onAppState = React.useEffectEvent((nextState: string) => {
    if (nextState === "active") {
      if (autoPausedRef.current) {
        autoPausedRef.current = false;
        if (phaseRef.current === "running" && !intervalRef.current) {
          intervalRef.current = setInterval(tick, 1000);
          announceResume();
        }
      }
    } else if (phaseRef.current === "running" && !stopDialogOpenRef.current && intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
      autoPausedRef.current = true;
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => onAppState(state));

    return () => sub.remove();
  }, []);

  // Re-speaks whatever segment is already in progress, with no "Round N
  // start" phrasing or bell/beep — those belong to a segment actually
  // starting, not to resuming one that was already underway. Used whenever
  // the timer resumes (manual pause, or coming back from the background)
  // so the user isn't left guessing what they were doing.
  function announceResume() {
    const seg = segmentRef.current;
    if (seg === "warmup") {
      speak("Warm up");
    } else if (seg === "work") {
      const i = exerciseIndexRef.current;
      speak(`${exerciseNameAt(i)}. ${workCue(exerciseIdAt(i))}`);
    } else {
      speak("Rest");
    }
    buzz("light");
  }

  function exerciseNameAt(i: number) {
    const entry = entries[i];
    return exercises.find((e) => e.id === entry?.exerciseId)?.name ?? "Exercise";
  }

  function exerciseIdAt(i: number) {
    return entries[i]?.exerciseId;
  }

  // Shadow Boxing isn't rep-counted, so "do as many as you can" doesn't fit —
  // announce the work duration instead, same as the countdown the screen shows.
  function workCue(exerciseId: string | undefined) {
    return exerciseId === "shadow-boxing" ? `${workSec} seconds.` : "Do as many as you can.";
  }

  function durationFor(seg: Segment) {
    if (seg === "warmup") return warmupSec;
    if (seg === "work") return workSec;
    if (seg === "rest") return restSec;
    return roundRestSec;
  }

  function startSegment(nextRound: number, nextExerciseIndex: number, nextSegment: Segment) {
    roundRef.current = nextRound;
    exerciseIndexRef.current = nextExerciseIndex;
    segmentRef.current = nextSegment;
    const dur = durationFor(nextSegment);
    secondsLeftRef.current = dur;
    setRound(nextRound);
    setExerciseIndex(nextExerciseIndex);
    setSegment(nextSegment);
    setSecondsLeft(dur);

    if (nextSegment === "warmup") {
      playSound(bellPlayer);
      speak("Warm up");
      buzz("light");
    } else if (nextSegment === "work") {
      const name = exerciseNameAt(nextExerciseIndex);
      const prefix = nextExerciseIndex === 0 && nextRound > 1 ? `Round ${nextRound} start. ${name}` : name;
      playSound(bellPlayer);
      speak(`${prefix}. ${workCue(exerciseIdAt(nextExerciseIndex))}`);
      buzz("light");
    } else {
      playSound(beepPlayer);
      setTimeout(() => playSound(beepPlayer), 250);
      speak("Rest");
      buzz("light");
    }
  }

  function finish() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    speak("Workout complete");
    buzz("heavy");
    playSound(cheerPlayer);
    setPhase("done");
  }

  function advance() {
    const r = roundRef.current;
    const i = exerciseIndexRef.current;
    const seg = segmentRef.current;
    const lastExercise = i >= entries.length - 1;

    if (seg === "warmup") {
      startSegment(1, 0, "work");
    } else if (seg === "work") {
      const entry = entries[i];
      // By entry id, not exerciseId — Foundations' Day 5/12/18 repeat the
      // same exercise twice in one day, so an exerciseId match would log
      // every set to both of that exercise's slots at once.
      if (entry) addSetToEntry(entry.id, { durationSec: workSec });
      if (!lastExercise) {
        startSegment(r, i + 1, "rest");
      } else if (r < rounds) {
        startSegment(r, i, "roundRest");
      } else {
        finish();
      }
    } else if (seg === "rest") {
      startSegment(r, i, "work");
    } else {
      startSegment(r + 1, 0, "work");
    }
  }

  function tick() {
    secondsLeftRef.current -= 1;
    setSecondsLeft(secondsLeftRef.current);
    totalElapsedRef.current += 1;
    setTotalElapsed(totalElapsedRef.current);
    if (secondsLeftRef.current <= 0) advance();
  }

  function beginRunning() {
    setPhase("running");
    totalElapsedRef.current = 0;
    setTotalElapsed(0);
    startSegment(1, 0, warmupSec > 0 ? "warmup" : "work");
    intervalRef.current = setInterval(tick, 1000);
  }

  function readyTick() {
    readySecondsLeftRef.current -= 1;
    setReadySecondsLeft(readySecondsLeftRef.current);
    if (readySecondsLeftRef.current <= 0) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
      playSound(beepPlayer);
      buzz("heavy");
      beginRunning();
    } else {
      buzz("light");
    }
  }

  function handleStart() {
    if (entries.length === 0) return;
    setPhase("ready");
    readySecondsLeftRef.current = READY_SECONDS;
    setReadySecondsLeft(READY_SECONDS);
    speak("Get ready");
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(readyTick, 1000);
  }

  function handleSkip() {
    const r = roundRef.current;
    const i = exerciseIndexRef.current;
    const seg = segmentRef.current;

    // Warmup is the only segment with no "current exercise" to skip past —
    // skipping it just moves into the first exercise's work. Every other
    // segment (work, the rest before an exercise, or the rest between
    // rounds) always skips straight past whichever exercise is "up next"
    // (exerciseIndexRef.current) to the one after it, with no partial rest
    // and without crediting a set for the exercise being skipped.
    if (seg === "warmup") {
      startSegment(1, 0, "work");
      return;
    }

    const lastExercise = i >= entries.length - 1;
    if (!lastExercise) {
      startSegment(r, i + 1, "work");
    } else if (r < rounds) {
      startSegment(r + 1, 0, "work");
    } else {
      finish();
    }
  }

  async function handleFinishAndReturn() {
    await finishWorkout(`${rounds} of ${rounds} rounds`);
    router.back();
  }

  function handlePause() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setStopDialogOpen(true);
  }

  function handleResumeFromStop() {
    setStopDialogOpen(false);
    intervalRef.current = setInterval(tick, 1000);
    announceResume();
  }

  function handleDiscardStop() {
    setStopDialogOpen(false);
    cancelWorkout();
    router.back();
  }

  async function handleSaveStopToHistory() {
    setStopDialogOpen(false);
    // roundRest only ever follows the last exercise of a round, so at that
    // point the current round is fully done; any other segment mid-round
    // means only the prior rounds counted as complete.
    const roundsCompleted = segment === "roundRest" ? round : Math.max(0, round - 1);
    await finishWorkout(`${roundsCompleted} of ${rounds} rounds (stopped early)`);
    router.back();
  }

  const isWork = phase === "running" && segment === "work";
  const foreground = isWork ? redesignColors.ink : redesignColors.text;
  const segmentLabel =
    segment === "warmup" ? "Warm-up" : segment === "work" ? "Work" : segment === "roundRest" ? "Round rest" : "Rest";
  // Between rounds exerciseIndex still points at the round just finished, so
  // what's up next is the first exercise again.
  const shownIndex = segment === "roundRest" ? 0 : exerciseIndex;
  // Progress bars: during work the current exercise counts as filled; during
  // rest only the finished ones do.
  const filledBars = segment === "work" ? exerciseIndex + 1 : segment === "roundRest" ? entries.length : exerciseIndex;
  const totalWorkSec = workSec * rounds * entries.length;

  return (
    <>
      {/* The work screen is yellow, which needs dark status bar text. */}
      {isWork && <StatusBar style="dark" />}
      {phase === "done" && <Confetti />}
      <View style={[styles.screen, layout.sides, isWork && styles.screenWork, { paddingTop: insets.top }]}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, wide && phase === "running" && { flexGrow: 1, paddingVertical: 6 }]}
          scrollEnabled={wide || phase !== "done"}
        >
          {phase === "setup" && (
            <View style={styles.centerWrap}>
              <Text style={[styles.heading, fonts.display]}>{dayLabel}</Text>
              <Text style={[styles.subtitle, fonts.body]}>
                {warmupSec > 0 ? `${formatDuration(warmupSec)} warmup, then ` : ""}
                {entries.length} exercise{entries.length === 1 ? "" : "s"} · {workSec}s work / {restSec}s rest ·{" "}
                {rounds} rounds · {roundRestSec}s between rounds
              </Text>
              <Text style={[styles.subtitle, fonts.body]}>
                {entries.map((e) => exercises.find((ex) => ex.id === e.exerciseId)?.name ?? e.exerciseId).join(" → ")}
              </Text>
              <View style={styles.previewRow}>
                {entries.map((e) => (
                  <View key={e.id} style={styles.previewItem}>
                    <ExerciseSketch exerciseId={e.exerciseId} size={72} style={styles.paper} />
                    <Text style={[styles.previewLabel, fonts.body]} numberOfLines={2}>
                      {exercises.find((ex) => ex.id === e.exerciseId)?.name ?? e.exerciseId}
                    </Text>
                  </View>
                ))}
              </View>
              <Button
                title="Start"
                onPress={handleStart}
                disabled={entries.length === 0}
                style={styles.primaryButton}
                textStyle={[styles.primaryButtonText, fonts.strong]}
              />
              <Button
                title="Cancel"
                variant="ghost"
                textStyle={fonts.strong}
                onPress={() => {
                  cancelWorkout();
                  router.back();
                }}
              />
            </View>
          )}

          {phase === "ready" && (
            <View style={styles.centerWrap}>
              <Text style={[styles.heading, fonts.display]}>Get ready</Text>
              <Text style={[styles.readyCountdown, fonts.display, wide && { fontSize: Math.min(160, windowHeight * 0.4) }]} maxFontSizeMultiplier={1}>
                {readySecondsLeft}
              </Text>
            </View>
          )}

          {phase === "running" && (
            <View style={[styles.runningWrap, !isWork && styles.runningWrapRest, wide && isWork && layout.split, wide && !isWork && { gap: 2, paddingBottom: 0, justifyContent: "center" }]}>
              <View style={styles.statusRow}>
                <Text style={[styles.statusText, fonts.strong, { color: foreground }]}>
                  {segment === "warmup" ? "Get ready" : `Round ${round} of ${rounds}`}
                </Text>
                <Text style={[styles.statusText, fonts.strong, { color: foreground }]}>
                  {formatDuration(totalElapsed)} total
                </Text>
              </View>
              <View
                style={styles.barRow}
                accessible
                accessibilityLabel={`Exercise ${shownIndex + 1} of ${entries.length}`}
              >
                {entries.map((e, i) => (
                  <View
                    key={e.id}
                    style={[
                      styles.bar,
                      isWork
                        ? { backgroundColor: i < filledBars ? redesignColors.ink : redesignColors.trackOnYellow }
                        : { backgroundColor: i < filledBars ? redesignColors.yellow : redesignColors.line },
                    ]}
                  />
                ))}
              </View>
              {segment !== "warmup" && (
                <View style={styles.exerciseBlock}>
                  {!isWork && <Text style={[styles.upNext, fonts.strong]}>Up next</Text>}
                  <Text
                    style={[styles.exerciseLabel, fonts.display, { color: foreground }, wide && { fontSize: 28 }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {exerciseNameAt(shownIndex)}
                  </Text>
                </View>
              )}
              {isWork && (
                <ExerciseSketch animate size={sketchHeight} playing={!stopDialogOpen}
                  exerciseId={exerciseIdAt(exerciseIndex) ?? ""}
                  style={[styles.paper, styles.sketchPanel, { height: sketchHeight }, wide && layout.media]}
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
                {segment === "warmup" ? formatDuration(secondsLeft) : secondsLeft}
              </Text>
              <Animated.Text style={[styles.segmentLabel, fonts.strong, { color: foreground, opacity: blinkAnim }]}>
                {segment === "work" && exerciseIdAt(exerciseIndex) !== "shadow-boxing"
                  ? "Work: as many as you can"
                  : segmentLabel}
              </Animated.Text>
            </View>
          )}

          {phase === "done" && (
            <View style={styles.centerWrap}>
              <View style={styles.doneBadge}>
                <Text style={styles.doneBadgeText}>✓</Text>
              </View>
              <Text style={styles.celebrateEmoji}>🎉🥳🎉</Text>
              <Text style={[styles.heading, fonts.display]}>Circuit complete</Text>
              <View style={styles.statGrid}>
                {[
                  { value: rounds, label: "Rounds" },
                  { value: formatDuration(totalWorkSec), label: "Work time" },
                  { value: formatDuration(totalElapsed), label: "Total time" },
                ].map((stat) => (
                  <Card key={stat.label} style={styles.statBox}>
                    <Text style={[styles.statVal, fonts.display]}>{stat.value}</Text>
                    <Text style={[styles.statLabel, fonts.body]}>{stat.label}</Text>
                  </Card>
                ))}
              </View>
              <Text style={[styles.savedNote, fonts.body]}>Logged a set for each exercise, every round.</Text>
              <HoldToFinishButton
                onConfirm={handleFinishAndReturn}
                style={styles.holdButton}
                fillColor={redesignColors.line}
              />
            </View>
          )}
        </ScrollView>
        {/* Outside the ScrollView so Pause and Skip are always on screen. */}
        {phase === "running" && (
          <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
            <Button
              title="Pause"
              onPress={handlePause}
              style={[styles.actionBtn, { backgroundColor: isWork ? redesignColors.ink : redesignColors.yellow }]}
              textStyle={[styles.actionText, fonts.strong, { color: isWork ? redesignColors.text : redesignColors.ink }]}
            />
            <Button
              title="Skip"
              variant="ghost"
              onPress={handleSkip}
              style={[styles.actionBtn, styles.outlineBtn, { borderColor: foreground }]}
              textStyle={[styles.actionText, fonts.strong, { color: foreground }]}
            />
          </View>
        )}
      </View>
      <StopWorkoutDialog
        visible={stopDialogOpen}
        message="Save your progress so far to history, or discard this workout entirely."
        onSaveToHistory={handleSaveStopToHistory}
        onDiscard={handleDiscardStop}
        onCancel={handleResumeFromStop}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  screenWork: { backgroundColor: redesignColors.yellow },
  scroll: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.md, gap: spacing.md },
  centerWrap: { alignItems: "center", gap: spacing.sm, paddingTop: spacing.xl },
  heading: { color: redesignColors.text, fontSize: 40, textAlign: "center" },
  subtitle: { color: redesignColors.textMuted, fontSize: 15, textAlign: "center", marginTop: spacing.xs },
  paper: { backgroundColor: redesignColors.paper },
  previewRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.sm,
    marginVertical: spacing.sm,
    maxWidth: 360,
  },
  previewItem: { alignItems: "center", width: 72 },
  previewLabel: { color: redesignColors.textMuted, fontSize: 13, marginTop: 4, textAlign: "center" },
  primaryButton: { backgroundColor: redesignColors.yellow, alignSelf: "stretch" },
  primaryButtonText: { color: redesignColors.ink, fontSize: 18 },
  readyCountdown: { color: redesignColors.yellow, fontSize: 200, fontVariant: ["tabular-nums"] },
  runningWrap: { flexGrow: 1, alignItems: "center", gap: spacing.sm },
  runningWrapRest: { paddingBottom: spacing.xl },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignSelf: "stretch" },
  statusText: { fontSize: 16, fontVariant: ["tabular-nums"] },
  barRow: { flexDirection: "row", gap: 6, alignSelf: "stretch" },
  bar: { flex: 1, height: 8, borderRadius: 2 },
  exerciseBlock: { alignSelf: "stretch", alignItems: "center", marginTop: spacing.sm },
  upNext: { color: redesignColors.textMuted, fontSize: 18 },
  exerciseLabel: { fontSize: 42, textAlign: "center", alignSelf: "stretch" },
  sketchPanel: { width: "100%", borderRadius: 20 },
  countdown: { fontVariant: ["tabular-nums"], textAlign: "center" },
  segmentLabel: { fontSize: 20, textAlign: "center" },
  footer: { flexDirection: "row", gap: spacing.sm, padding: spacing.md },
  actionBtn: { flex: 1, minHeight: 60 },
  outlineBtn: { borderWidth: 2 },
  actionText: { fontSize: 18 },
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
  statBox: { alignItems: "center", minWidth: 90, backgroundColor: redesignColors.ink, borderColor: redesignColors.line },
  statVal: { color: redesignColors.text, fontSize: 26, fontVariant: ["tabular-nums"] },
  statLabel: { color: redesignColors.textMuted, fontSize: 13, marginTop: 2 },
  savedNote: { color: redesignColors.textMuted, fontSize: 13, marginTop: spacing.xs },
  holdButton: {
    marginTop: spacing.md,
    minWidth: 220,
    backgroundColor: redesignColors.ink,
    borderColor: redesignColors.yellow,
  },
});
