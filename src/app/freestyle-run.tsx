import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, ScrollView, Platform, AppState } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { useAudioPlayer } from "expo-audio";
import { Button } from "@/components/Button";
import { Confetti } from "@/components/Confetti";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { HoldToFinishButton } from "@/components/HoldToFinishButton";
import { StopWorkoutDialog } from "@/components/StopWorkoutDialog";
import { useKeepAwakeWhile } from "@/hooks/useKeepAwakeWhile";
import { useActiveWorkout } from "@/store/activeWorkout";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import {
  FreestyleConfig,
  buildSchedule,
  describeConfig,
  formatInfo,
  isTimed,
  roundLabel,
  stepAt,
  totalSteps,
} from "@/lib/formats";
import { getMaleVoiceId } from "@/lib/voice";
import { redesignButtons, redesignColors, useRedesignFonts } from "@/redesign";
import { spacing } from "@/theme";

type Phase = "ready" | "running" | "done";
type AudioPlayerInstance = ReturnType<typeof useAudioPlayer>;
const READY_SECONDS = 10;

function speak(text: string) {
  getMaleVoiceId()
    .then((voice) => Speech.speak(text, { rate: 1.0, useApplicationAudioSession: false, voice }))
    .catch(() => {});
}

function buzz(style: "light" | "heavy") {
  if (Platform.OS === "web") return;
  Haptics.impactAsync(style === "heavy" ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Leave the run screen; falls back to Home if there's no screen to go back to.
const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

const clock = (sec: number) => {
  const s = Math.max(0, sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export default function FreestyleRun() {
  const { session, freestyle } = useActiveWorkout();
  if (!session || !freestyle) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.heading}>No workout in progress</Text>
        <Button title="Go back" onPress={leave} style={redesignButtons.primary} textStyle={redesignButtons.primaryText} />
      </View>
    );
  }
  return <Runner config={freestyle} />;
}

function Runner({ config }: { config: FreestyleConfig }) {
  const { session, addSetToEntry, finishWorkout, cancelWorkout } = useActiveWorkout();
  const { exercises } = useExerciseLibrary();
  const insets = useSafeAreaInsets();
  const fonts = useRedesignFonts();
  const entries = session?.entries ?? [];
  const info = formatInfo(config.format);
  const timedFormat = config.format === "emom" || config.format === "tabata";
  const [schedule] = useState(() => buildSchedule(config));
  const capSec = config.format === "amrap" ? config.minutes * 60 : 0;
  const stepCount = totalSteps(config);

  const bellPlayer = useAudioPlayer(require("../../assets/sounds/bell.wav"));
  const beepPlayer = useAudioPlayer(require("../../assets/sounds/beep.wav"));
  const cheerPlayer = useAudioPlayer(require("../../assets/sounds/crowd-cheer.mp3"));
  const playSound = (player: AudioPlayerInstance) => {
    player.seekTo(0).then(() => player.play()).catch(() => {});
  };

  const [phase, setPhase] = useState<Phase>("ready");
  const [readyLeft, setReadyLeft] = useState(READY_SECONDS);
  const [elapsed, setElapsed] = useState(0);
  const [segIndex, setSegIndex] = useState(0);
  const [segLeft, setSegLeft] = useState(schedule[0]?.sec ?? 0);
  const [stepIndex, setStepIndex] = useState(0);
  const [stopOpen, setStopOpen] = useState(false);
  const [stoppedEarly, setStoppedEarly] = useState(false);
  const [score, setScore] = useState("");
  useKeepAwakeWhile(phase !== "done");

  const phaseRef = useRef<Phase>("ready");
  const readyRef = useRef(READY_SECONDS);
  const elapsedRef = useRef(0);
  const segIndexRef = useRef(0);
  const segLeftRef = useRef(schedule[0]?.sec ?? 0);
  const stepIndexRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoPausedRef = useRef(false);
  const stopOpenRef = useRef(false);

  const nameAt = (item: number) =>
    exercises.find((e) => e.id === config.items[item]?.exerciseId)?.name ?? "Exercise";
  const timedAt = (item: number) => isTimed(exercises.find((e) => e.id === config.items[item]?.exerciseId), config.format);
  const amountText = (item: number, reps: number) => (timedAt(item) ? `${reps} seconds` : `${reps} reps`);

  function log(item: number, amount: number, seconds?: number) {
    const entry = entries[item];
    if (!entry) return;
    if (seconds !== undefined) addSetToEntry(entry.id, { durationSec: seconds });
    else addSetToEntry(entry.id, timedAt(item) ? { durationSec: amount } : { reps: amount });
  }

  function stopTimer() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
  }
  function startTimer(fn: () => void) {
    stopTimer();
    intervalRef.current = setInterval(fn, 1000);
  }
  useEffect(() => stopTimer, []);

  // The score that gets saved with the session and shown when done.
  function result(): string {
    const n = config.items.length;
    if (config.format === "emom") {
      const done = schedule.slice(0, segIndexRef.current).length;
      return `${done} of ${schedule.length} minutes`;
    }
    if (config.format === "tabata") {
      const done = schedule.slice(0, segIndexRef.current).filter((s) => s.kind === "work").length;
      return `${done} of ${config.rounds} rounds`;
    }
    const steps = stepIndexRef.current;
    if (config.format === "amrap") {
      const full = Math.floor(steps / n);
      let extra = 0;
      for (let i = full * n; i < steps; i++) extra += stepAt(config, i)?.reps ?? 0;
      return extra > 0 ? `${plural(full, "round")} + ${plural(extra, "rep")}` : plural(full, "round");
    }
    const finished = stepCount !== null && steps >= stepCount;
    return finished ? `Time ${clock(elapsedRef.current)}` : `${steps} of ${stepCount} done in ${clock(elapsedRef.current)}`;
  }

  function complete() {
    stopTimer();
    setScore(result());
    setPhase("done");
    phaseRef.current = "done";
    speak("Workout complete");
    buzz("heavy");
    playSound(cheerPlayer);
  }

  // --- Timed formats (EMOM, Tabata) ---
  function announceSegment(i: number) {
    const seg = schedule[i];
    if (!seg) return;
    if (seg.kind === "work") {
      playSound(bellPlayer);
      const target = config.format === "emom" ? amountText(seg.item, config.items[seg.item].reps) : "Go";
      speak(`${nameAt(seg.item)}. ${target}`);
    } else {
      playSound(beepPlayer);
      setTimeout(() => playSound(beepPlayer), 250);
      speak("Rest");
    }
    buzz("light");
  }

  function startSegment(i: number) {
    segIndexRef.current = i;
    segLeftRef.current = schedule[i].sec;
    setSegIndex(i);
    setSegLeft(schedule[i].sec);
    announceSegment(i);
  }

  function endSegment() {
    const seg = schedule[segIndexRef.current];
    if (seg.kind === "work") {
      if (config.format === "tabata") log(seg.item, 0, seg.sec);
      else log(seg.item, config.items[seg.item].reps);
    }
    const next = segIndexRef.current + 1;
    if (next >= schedule.length) {
      // Point past the end so the done screen counts every segment.
      segIndexRef.current = next;
      setSegIndex(next);
      complete();
    } else startSegment(next);
  }

  // --- Task formats (AMRAP, For Time, Chipper, Ladder) ---
  function announceStep(i: number) {
    const step = stepAt(config, i);
    if (!step) return;
    const n = config.items.length;
    const roundStart = i % n === 0 && i > 0 ? `${roundLabel(config, step.round)}. ` : "";
    speak(`${roundStart}${nameAt(step.item)}. ${amountText(step.item, step.reps)}`);
  }

  function handleDone() {
    const step = stepAt(config, stepIndexRef.current);
    if (!step || phaseRef.current !== "running") return;
    log(step.item, step.reps);
    buzz("light");
    const next = stepIndexRef.current + 1;
    stepIndexRef.current = next;
    setStepIndex(next);
    if (!stepAt(config, next)) complete();
    else announceStep(next);
  }

  // --- Shared clock ---
  function tick() {
    elapsedRef.current += 1;
    setElapsed(elapsedRef.current);
    if (timedFormat) {
      segLeftRef.current -= 1;
      setSegLeft(segLeftRef.current);
      if (segLeftRef.current <= 0) endSegment();
    } else if (capSec) {
      const left = capSec - elapsedRef.current;
      if (left === 60 && capSec > 60) speak("One minute left");
      if (left <= 3 && left > 0) playSound(beepPlayer);
      if (left <= 0) complete();
    }
  }

  function beginRunning() {
    setPhase("running");
    phaseRef.current = "running";
    playSound(bellPlayer);
    buzz("heavy");
    if (timedFormat) startSegment(0);
    else announceStep(0);
    startTimer(tick);
  }

  function readyTick() {
    readyRef.current -= 1;
    setReadyLeft(readyRef.current);
    if (readyRef.current <= 0) beginRunning();
    else if (readyRef.current <= 3) {
      playSound(beepPlayer);
      buzz("light");
    }
  }

  useEffect(() => {
    speak(`${info.name}. Get ready`);
    startTimer(readyTick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pause while the app is in the background instead of skipping ahead.
  const onAppState = React.useEffectEvent((state: string) => {
    if (state === "active") {
      if (autoPausedRef.current && phaseRef.current !== "done" && !intervalRef.current) {
        autoPausedRef.current = false;
        startTimer(phaseRef.current === "ready" ? readyTick : tick);
      }
    } else if (phaseRef.current !== "done" && !stopOpenRef.current && intervalRef.current) {
      stopTimer();
      autoPausedRef.current = true;
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => onAppState(s));
    return () => sub.remove();
  }, []);

  function handlePause() {
    stopTimer();
    stopOpenRef.current = true;
    setStopOpen(true);
  }
  function handleResume() {
    stopOpenRef.current = false;
    setStopOpen(false);
    startTimer(phaseRef.current === "ready" ? readyTick : tick);
  }
  function handleDiscard() {
    setStopOpen(false);
    cancelWorkout();
    leave();
  }
  async function handleSaveEarly() {
    setStopOpen(false);
    setStoppedEarly(true);
    await finishWorkout(`${result()} (stopped early)`);
    leave();
  }
  async function handleFinish() {
    await finishWorkout(result());
    leave();
  }

  // ---------- Render ----------
  const seg = schedule[Math.min(segIndex, schedule.length - 1)];
  const step = stepAt(config, stepIndex);
  const nextStep = stepAt(config, stepIndex + 1);
  const isRest = timedFormat && seg?.kind === "rest";
  const currentItem = timedFormat ? seg?.item ?? 0 : step?.item ?? 0;
  const nextTimedWork = timedFormat ? schedule.slice(segIndex + 1).find((s) => s.kind === "work") : undefined;

  const statusLeft = timedFormat ? seg?.label ?? "" : step ? roundLabel(config, step.round) : "";
  const statusRight = timedFormat
    ? `${clock(elapsed)} total`
    : stepCount
      ? `${Math.min(stepIndex + 1, stepCount)} of ${stepCount}`
      : `${plural(Math.floor(stepIndex / config.items.length), "round")} done`;
  const bigClock = timedFormat ? (segLeft >= 60 ? clock(segLeft) : String(segLeft)) : capSec ? clock(capSec - elapsed) : clock(elapsed);
  const target = timedFormat
    ? isRest
      ? "Rest"
      : config.format === "tabata"
        ? "As many as you can"
        : amountText(currentItem, config.items[currentItem].reps)
    : step
      ? amountText(step.item, step.reps)
      : "";
  const nextText = timedFormat
    ? nextTimedWork && `${nameAt(nextTimedWork.item)}`
    : nextStep && `${nameAt(nextStep.item)} · ${amountText(nextStep.item, nextStep.reps)}`;

  return (
    <>
      {phase === "done" && !stoppedEarly && <Confetti />}
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <ScrollView contentContainerStyle={styles.content}>
          {phase === "ready" && (
            <View style={styles.center}>
              <Text style={[styles.kicker, fonts.strong]}>{describeConfig(config)}</Text>
              <Text style={[styles.heading, fonts.display]}>Get ready</Text>
              <Text style={[styles.readyCount, fonts.display]} maxFontSizeMultiplier={1}>
                {readyLeft}
              </Text>
              <Text style={[styles.muted, fonts.body]}>First up: {nameAt(timedFormat ? schedule[0]?.item ?? 0 : 0)}</Text>
            </View>
          )}

          {phase === "running" && (
            <View style={styles.running}>
              <View style={styles.statusRow}>
                <Text style={[styles.status, fonts.strong]}>{statusLeft}</Text>
                <Text style={[styles.status, fonts.strong]}>{statusRight}</Text>
              </View>
              <Text style={[styles.kicker, fonts.strong]}>
                {info.name}
                {capSec ? " · total time left" : timedFormat ? "" : " · clock running"}
              </Text>
              <Text style={[styles.bigClock, fonts.display, isRest && { color: redesignColors.textMuted }]} maxFontSizeMultiplier={1}>
                {bigClock}
              </Text>
              {!isRest && (
                <>
                  <Text style={[styles.exercise, fonts.display]} numberOfLines={1} adjustsFontSizeToFit>
                    {nameAt(currentItem)}
                  </Text>
                  <Text style={[styles.target, fonts.display]}>{target}</Text>
                  <ExerciseSketch
                    animate
                    exerciseId={config.items[currentItem]?.exerciseId ?? ""}
                    size={200}
                    playing={!stopOpen}
                    style={styles.sketch}
                  />
                </>
              )}
              {isRest && <Text style={[styles.target, fonts.display]}>Rest</Text>}
              {!!nextText && <Text style={[styles.muted, fonts.body]}>Next: {nextText}</Text>}
              {capSec > 0 && (
                <Text style={[styles.muted, fonts.body]}>
                  Each round: {config.items.map((it, i) => `${amountText(i, it.reps)} ${nameAt(i)}`).join(" → ")}
                </Text>
              )}
              {config.format === "emom" && !isRest && (
                <Text style={[styles.muted, fonts.body]}>Finish your reps, then rest until the next minute.</Text>
              )}
            </View>
          )}

          {phase === "done" && (
            <View style={styles.center}>
              <Text style={styles.emoji}>{stoppedEarly ? "💪" : "🎉🥳🎉"}</Text>
              <Text style={[styles.heading, fonts.display]}>Workout complete</Text>
              <Text style={[styles.kicker, fonts.strong]}>{describeConfig(config)}</Text>
              <View style={styles.scoreBox}>
                <Text style={[styles.score, fonts.display]}>{score}</Text>
                <Text style={[styles.muted, fonts.body]}>Total time {clock(elapsed)}</Text>
              </View>
              <Text style={[styles.muted, fonts.body]}>Every finished set has been logged.</Text>
              <HoldToFinishButton onConfirm={handleFinish} style={styles.hold} fillColor={redesignColors.line} />
            </View>
          )}
        </ScrollView>

        {phase !== "done" && (
          <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
            <Button
              title={phase === "ready" ? "Cancel" : "Pause"}
              variant="ghost"
              onPress={handlePause}
              style={[styles.footerBtn, styles.outline]}
              textStyle={[styles.footerText, fonts.strong, { color: redesignColors.text }]}
            />
            {phase === "running" && !timedFormat && (
              <Button
                title="Done ✓"
                onPress={handleDone}
                style={[styles.footerBtn, styles.doneBtn, redesignButtons.primary]}
                textStyle={[redesignButtons.primaryText, styles.footerText, fonts.strong]}
              />
            )}
          </View>
        )}
      </View>
      <StopWorkoutDialog
        visible={stopOpen}
        message="Save what you've done so far to history, or discard this workout."
        onSaveToHistory={handleSaveEarly}
        onDiscard={handleDiscard}
        onCancel={handleResume}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  content: { flexGrow: 1, padding: spacing.md, gap: spacing.md, maxWidth: 760, width: "100%", alignSelf: "center" },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.md },
  heading: { color: redesignColors.text, fontSize: 40, textAlign: "center" },
  kicker: { color: redesignColors.textMuted, fontSize: 15, letterSpacing: 1, textTransform: "uppercase", textAlign: "center" },
  muted: { color: redesignColors.textMuted, fontSize: 15, textAlign: "center" },
  readyCount: { color: redesignColors.yellow, fontSize: 180, fontVariant: ["tabular-nums"] },
  running: { alignItems: "center", gap: spacing.xs },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignSelf: "stretch" },
  status: { color: redesignColors.text, fontSize: 16, fontVariant: ["tabular-nums"] },
  bigClock: { color: redesignColors.yellow, fontSize: 110, lineHeight: 118, fontVariant: ["tabular-nums"] },
  exercise: { color: redesignColors.text, fontSize: 38, textAlign: "center", alignSelf: "stretch" },
  target: { color: redesignColors.yellow, fontSize: 30, textAlign: "center" },
  sketch: { width: "100%", height: 200, borderRadius: 20, backgroundColor: redesignColors.paper, marginVertical: spacing.sm },
  emoji: { fontSize: 32 },
  scoreBox: {
    alignItems: "center",
    padding: spacing.md,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: redesignColors.line,
    alignSelf: "stretch",
    gap: 4,
  },
  score: { color: redesignColors.text, fontSize: 34, textAlign: "center" },
  hold: { marginTop: spacing.md, minWidth: 220, backgroundColor: redesignColors.ink, borderColor: redesignColors.yellow },
  footer: { flexDirection: "row", gap: spacing.sm, padding: spacing.md },
  footerBtn: { flex: 1, minHeight: 60 },
  doneBtn: { flex: 2 },
  outline: { borderWidth: 2, borderColor: redesignColors.text },
  footerText: { fontSize: 18 },
});
