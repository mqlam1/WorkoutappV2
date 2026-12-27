import React, { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, View, Text, StyleSheet, Platform, AppState } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { useAudioPlayer } from "expo-audio";
import { Button } from "@/components/Button";
import { useTimerLayout } from "@/hooks/useTimerLayout";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { useKeepAwakeWhile } from "@/hooks/useKeepAwakeWhile";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { useWarmupProgress, warmupDayKey } from "@/store/warmupProgress";
import { usePlans } from "@/hooks/usePlans";
import { buildDayWarmup, WARMUP_ROUNDS } from "@/lib/plans";
import { getMaleVoiceId } from "@/lib/voice";
import { colors, spacing, typography } from "@/theme";

type Phase = "ready" | "running" | "done";
type AudioPlayerInstance = ReturnType<typeof useAudioPlayer>;

const READY_SECONDS = 10;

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

export default function WarmupTimerScreen() {
  const { planId, dayIndex: dayIndexParam } = useLocalSearchParams<{ planId: string; dayIndex: string }>();
  const dayIndex = Number(dayIndexParam);
  const { exercises } = useExerciseLibrary();
  const { markDone } = useWarmupProgress();
  const { plans } = usePlans();
  const insets = useSafeAreaInsets();
  const layout = useTimerLayout(false);
  const { wide } = layout;

  const plan = plans.find((p) => p.id === planId);
  const day = plan?.days[dayIndex];
  const warmupSteps = useMemo(() => (day ? buildDayWarmup(day) : []), [day]);
  const itemsPerRound = day ? day.items.length : 0;

  const beepPlayer = useAudioPlayer(require("../../assets/sounds/beep.wav"));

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

  const [phase, setPhase] = useState<Phase>("ready");
  const [readySecondsLeft, setReadySecondsLeft] = useState(READY_SECONDS);
  const [stepIndex, setStepIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(warmupSteps[0]?.durationSec ?? 0);
  useKeepAwakeWhile(!!day && phase !== "done");

  const readySecondsLeftRef = useRef(READY_SECONDS);
  const stepIndexRef = useRef(0);
  const secondsLeftRef = useRef(warmupSteps[0]?.durationSec ?? 0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoPausedRef = useRef(false);

  const phaseRef = useRef<Phase>(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  function startStep(index: number) {
    stepIndexRef.current = index;
    const dur = warmupSteps[index]?.durationSec ?? 0;
    secondsLeftRef.current = dur;
    setStepIndex(index);
    setSecondsLeft(dur);
    const name = exercises.find((e) => e.id === warmupSteps[index]?.exerciseId)?.name ?? "Warm up";
    const reps = warmupSteps[index]?.reps;
    const detail = reps != null ? `${reps} reps` : `${dur} seconds`;
    // Announce the round number whenever a new one starts, not just the
    // exercise name, so the "3 times thru" structure is audible, not just
    // visible on screen.
    const startsNewRound = itemsPerRound > 0 && index % itemsPerRound === 0;
    const round = itemsPerRound > 0 ? Math.floor(index / itemsPerRound) + 1 : 1;
    speak(startsNewRound ? `Round ${round}. ${name}, ${detail}` : `${name}, ${detail}`);
    buzz("light");
  }

  function finishWarmup() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    setPhase("done");
    markDone(warmupDayKey(planId, dayIndex));
    speak("Warmup complete");
    buzz("heavy");
  }

  function advanceStep() {
    const next = stepIndexRef.current + 1;
    if (next >= warmupSteps.length) {
      finishWarmup();
    } else {
      startStep(next);
    }
  }

  function tick() {
    secondsLeftRef.current -= 1;
    setSecondsLeft(secondsLeftRef.current);
    if (secondsLeftRef.current <= 0) advanceStep();
  }

  function beginRunning() {
    setPhase("running");
    startStep(0);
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

  // Kick off the "Get Ready" countdown as soon as the day's warmup steps are
  // available — gated on `day` rather than mount, because plans load async
  // (usePlans starts out empty) and the interval below closes over
  // `readyTick`/`beginRunning`/`startStep` as they exist right now; starting
  // it before `day` resolves would permanently lock the countdown onto an
  // empty warmupSteps array, so it only ever runs once, on the render where
  // `day` first becomes defined.
  useEffect(() => {
    if (!day || intervalRef.current) return;
    speak("Get ready");
    intervalRef.current = setInterval(readyTick, 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day]);

  // Same pause-on-background/resume-on-foreground pattern as the other
  // timers in this app — no catch-up, so no step is ever silently skipped.
  const onAppState = React.useEffectEvent((nextState: string) => {
    if (nextState === "active") {
      if (autoPausedRef.current) {
        autoPausedRef.current = false;
        if (phaseRef.current === "running" && !intervalRef.current) {
          intervalRef.current = setInterval(tick, 1000);
        }
      }
    } else if (phaseRef.current === "running" && intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
      autoPausedRef.current = true;
    }
  });
  useEffect(() => {
    const sub = AppState.addEventListener("change", state => onAppState(state));

    return () => sub.remove();
  }, []);

  function handleCancel() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;
    router.back();
  }

  const currentExerciseId = warmupSteps[stepIndex]?.exerciseId;
  const currentName = exercises.find((e) => e.id === currentExerciseId)?.name ?? "Warm up";
  const currentReps = warmupSteps[stepIndex]?.reps;
  const currentRound = itemsPerRound > 0 ? Math.floor(stepIndex / itemsPerRound) + 1 : 1;

  if (!plan || !day) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}>
        <Text style={typography.heading}>Day not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.screen, layout.sides]}
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, paddingHorizontal: 16 }}>
      <View style={[styles.centerWrap, wide && { padding: 0 }, wide && phase === "running" && layout.split]}>
        {phase === "ready" && (
          <>
            <Text style={typography.heading}>Get Ready</Text>
            <View style={[styles.ring, wide && { width: 100, height: 100 }]}>
              <Text style={styles.secondsText}>{readySecondsLeft}</Text>
            </View>
          </>
        )}

        {phase === "running" && (
          <>
            <Text style={styles.stepLabel}>
              Round {currentRound} of {WARMUP_ROUNDS}
            </Text>
            <ExerciseSketch animate exerciseId={currentExerciseId ?? ""} size={wide ? layout.panel : 180} style={wide ? layout.media : undefined} />
            <Text style={styles.exerciseLabel}>{currentName}</Text>
            <Text style={styles.repsLabel}>
              {currentReps != null ? `${currentReps} reps` : `${warmupSteps[stepIndex]?.durationSec ?? 0} seconds`}
            </Text>
            <View style={[styles.ring, wide && { width: 100, height: 100 }]}>
              <Text style={styles.secondsText}>{secondsLeft}</Text>
            </View>
            <View style={[styles.buttonRow, wide && { marginTop: 4 }]}>
              <Button title="Skip" variant="secondary" onPress={advanceStep} style={styles.actionBtn} />
              <Button title="Cancel" variant="ghost" onPress={handleCancel} style={styles.actionBtn} />
            </View>
          </>
        )}

        {phase === "done" && (
          <>
            <View style={styles.doneBadge}>
              <Text style={styles.doneBadgeText}>✓</Text>
            </View>
            <Text style={typography.heading}>Warmup complete</Text>
            <Button title="Continue" onPress={() => router.back()} style={{ marginTop: spacing.md, minWidth: 200 }} />
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  centerWrap: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.md },
  stepLabel: { color: colors.textMuted, fontSize: 14, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1 },
  exerciseLabel: { color: colors.text, fontSize: 22, fontWeight: "800", marginTop: spacing.xs },
  repsLabel: { color: colors.textMuted, fontSize: 15, fontWeight: "700" },
  ring: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 14,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginVertical: spacing.md,
  },
  secondsText: { color: colors.text, fontSize: 64, fontWeight: "800", fontVariant: ["tabular-nums"] },
  buttonRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
  actionBtn: { minWidth: 120 },
  doneBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.success,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  doneBadgeText: { color: colors.bg, fontSize: 28, fontWeight: "800" },
});
