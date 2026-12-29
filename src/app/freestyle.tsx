import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Button } from "@/components/Button";
import { ExercisePicker } from "@/components/ExercisePicker";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { useConfirm } from "@/components/ConfirmDialog";
import { useActiveWorkout } from "@/store/activeWorkout";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import {
  FORMATS,
  FormatId,
  FreestyleConfig,
  FreestyleItem,
  LADDER_PRESETS,
  describeConfig,
  formatInfo,
  isTimed,
  parseLadder,
} from "@/lib/formats";
import { redesignButtons, redesignColors, useRedesignFonts } from "@/redesign";
import { spacing } from "@/theme";

type Step = "type" | "exercises" | "details";
const STEP_TITLES: Record<Step, string> = {
  type: "1. Pick a workout type",
  exercises: "2. Pick your exercises",
  details: "3. Set reps and rounds",
};

function Stepper({
  value,
  onChange,
  step = 1,
  min = 1,
  max = 999,
  unit,
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
}) {
  const fonts = useRedesignFonts();
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel="Less" style={styles.stepBtn} onPress={() => onChange(clamp(value - step))}>
        <Text style={[styles.stepBtnText, fonts.display]}>−</Text>
      </Pressable>
      <TextInput
        style={[styles.stepValue, fonts.display]}
        keyboardType="number-pad"
        value={String(value)}
        onChangeText={(t) => onChange(clamp(Number(t.replace(/[^0-9]/g, "")) || min))}
        selectTextOnFocus
      />
      {unit && <Text style={[styles.stepUnit, fonts.body]}>{unit}</Text>}
      <Pressable accessibilityRole="button" accessibilityLabel="More" style={styles.stepBtn} onPress={() => onChange(clamp(value + step))}>
        <Text style={[styles.stepBtnText, fonts.display]}>+</Text>
      </Pressable>
    </View>
  );
}

export default function FreestyleSetup() {
  const insets = useSafeAreaInsets();
  const fonts = useRedesignFonts();
  const confirm = useConfirm();
  const { startWorkout } = useActiveWorkout();
  const { exercises } = useExerciseLibrary();
  const [step, setStep] = useState<Step>("type");
  const [format, setFormat] = useState<FormatId | null>(null);
  const [items, setItems] = useState<FreestyleItem[]>([]);
  const [minutes, setMinutes] = useState(12);
  const [rounds, setRounds] = useState(5);
  const [ladderText, setLadderText] = useState(LADDER_PRESETS[0]);
  const [pickerOpen, setPickerOpen] = useState(false);

  const info = format ? formatInfo(format) : null;
  const nameOf = (id: string) => exercises.find((e) => e.id === id)?.name ?? id;
  const ladder = parseLadder(ladderText);

  const pickFormat = (id: FormatId) => {
    setFormat(id);
    const f = formatInfo(id);
    if (id === "emom") setMinutes(10);
    if (id === "amrap") setMinutes(12);
    if (id === "tabata") setRounds(8);
    if (id === "rft") setRounds(5);
    setItems((prev) =>
      prev.map((it) => (isTimed(exercises.find((e) => e.id === it.exerciseId), id) ? it : { ...it, reps: f.defaultReps || it.reps }))
    );
    setStep("exercises");
  };

  const addItem = (exerciseId: string) => {
    const ex = exercises.find((e) => e.id === exerciseId);
    const reps = isTimed(ex, format) ? 30 : info?.defaultReps || 10;
    setItems((prev) => [...prev, { exerciseId, reps }]);
  };
  const updateReps = (i: number, reps: number) => setItems((prev) => prev.map((it, j) => (j === i ? { ...it, reps } : it)));
  const removeItem = (i: number) => setItems((prev) => prev.filter((_, j) => j !== i));
  const moveItem = (i: number, dir: -1 | 1) =>
    setItems((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const config: FreestyleConfig | null = format
    ? { format, items, minutes, rounds, ladder }
    : null;

  const handleDiscard = async () => {
    if (format || items.length > 0) {
      const ok = await confirm({
        title: "Discard workout?",
        message: "Nothing has been saved yet.",
        confirmLabel: "Discard",
        cancelLabel: "Keep editing",
        destructive: true,
      });
      if (!ok) return;
    }
    router.back();
  };

  const handleStart = () => {
    if (!config) return;
    startWorkout(
      items.map((it) => ({ exerciseId: it.exerciseId })),
      undefined,
      undefined,
      `Freestyle · ${describeConfig(config)}`,
      config
    );
    router.replace("/freestyle-run");
  };

  const canNext = step === "type" ? !!format : step === "exercises" ? items.length > 0 : format !== "ladder" || ladder.length > 0;
  const handleNext = () => {
    if (step === "type") setStep("exercises");
    else if (step === "exercises") setStep("details");
    else handleStart();
  };
  const handleBack = () => setStep(step === "details" ? "exercises" : "type");

  const summary = (() => {
    if (!config || items.length === 0) return "";
    const n = items.length;
    switch (config.format) {
      case "emom":
        return n > 1 ? `${minutes} minutes. Exercises take turns, one per minute.` : `${minutes} minutes, one set at the top of each minute.`;
      case "amrap":
        return `${minutes} minutes total for the whole workout. Each round: ${items.map((it) => `${it.reps} ${nameOf(it.exerciseId)}`).join(", ")}. Repeat rounds until time runs out.`;
      case "rft":
        return `${rounds} rounds of the circuit. The clock runs until you finish.`;
      case "tabata":
        return `${rounds} rounds of 20s work / 10s rest (${Math.ceil((rounds * 30 - 10) / 60)} min).${n > 1 ? " Exercises take turns each round." : ""}`;
      case "chipper":
        return `Work down the list once, top to bottom. The clock runs until you finish.`;
      case "ladder":
        return ladder.length ? `${ladder.length} rungs: ${ladder.join(" → ")} reps of every exercise.` : "Enter a rep scheme, e.g. 21-15-9.";
    }
  })();

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={styles.progressRow}>
          {(["type", "exercises", "details"] as Step[]).map((s, i) => (
            <View
              key={s}
              style={[styles.progressBar, i <= ["type", "exercises", "details"].indexOf(step) && styles.progressOn]}
            />
          ))}
        </View>
        {step !== "type" && (
          <Pressable accessibilityRole="button" onPress={handleBack} style={styles.backLink}>
            <Text style={[styles.backText, fonts.strong]}>‹ Back</Text>
          </Pressable>
        )}
        <Text style={[styles.title, fonts.display]}>{STEP_TITLES[step]}</Text>
        {info && step !== "type" && (
          <Text style={[styles.muted, fonts.body]}>
            {info.name} · {info.how}
          </Text>
        )}

        {step === "type" &&
          FORMATS.map((f) => {
            const selected = f.id === format;
            return (
              <Pressable
                key={f.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => pickFormat(f.id)}
                style={({ pressed }) => [styles.formatCard, selected && styles.formatCardOn, pressed && { opacity: 0.8 }]}
              >
                <View style={styles.formatHead}>
                  <Text style={[styles.formatName, fonts.display]}>{f.name}</Text>
                  <MaterialCommunityIcons name="chevron-right" size={24} color={redesignColors.ink} />
                </View>
                <Text style={[styles.formatStands, fonts.strong]}>{f.standsFor}</Text>
                <Text style={[styles.formatHow, fonts.body]}>{f.how}</Text>
                <Text style={[styles.formatBest, fonts.body]}>Best for: {f.bestFor}</Text>
              </Pressable>
            );
          })}

        {step === "exercises" && (
          <>
            {items.length === 0 && (
              <Text style={[styles.muted, fonts.body]}>Add at least one exercise. They&apos;ll run in this order.</Text>
            )}
            {items.map((it, i) => (
              <View key={it.exerciseId} style={styles.itemRow}>
                <ExerciseSketch exerciseId={it.exerciseId} size={52} style={styles.thumb} />
                <Text style={[styles.itemName, fonts.strong]} numberOfLines={2}>
                  {i + 1}. {nameOf(it.exerciseId)}
                </Text>
                <Pressable accessibilityLabel="Move up" hitSlop={6} style={styles.iconBtn} onPress={() => moveItem(i, -1)}>
                  <MaterialCommunityIcons name="arrow-up" size={20} color={i === 0 ? redesignColors.line : redesignColors.text} />
                </Pressable>
                <Pressable accessibilityLabel="Move down" hitSlop={6} style={styles.iconBtn} onPress={() => moveItem(i, 1)}>
                  <MaterialCommunityIcons name="arrow-down" size={20} color={i === items.length - 1 ? redesignColors.line : redesignColors.text} />
                </Pressable>
                <Pressable accessibilityLabel={`Remove ${nameOf(it.exerciseId)}`} hitSlop={6} style={styles.iconBtn} onPress={() => removeItem(i)}>
                  <MaterialCommunityIcons name="close" size={20} color={redesignColors.textMuted} />
                </Pressable>
              </View>
            ))}
            <Button
              title="+ Add exercise"
              onPress={() => setPickerOpen(true)}
              style={redesignButtons.outline}
              textStyle={[redesignButtons.outlineText, fonts.strong]}
            />
          </>
        )}

        {step === "details" && config && (
          <>
            {(format === "emom" || format === "amrap") && (
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, fonts.strong]}>{format === "emom" ? "Total minutes" : "Total time cap"}</Text>
                <Stepper value={minutes} onChange={setMinutes} max={90} unit="min" />
              </View>
            )}
            {(format === "rft" || format === "tabata") && (
              <View style={styles.settingRow}>
                <Text style={[styles.settingLabel, fonts.strong]}>Rounds</Text>
                <Stepper value={rounds} onChange={setRounds} max={50} />
              </View>
            )}
            {format === "ladder" && (
              <View style={{ gap: spacing.sm }}>
                <Text style={[styles.settingLabel, fonts.strong]}>Rep scheme</Text>
                <View style={styles.chipRow}>
                  {LADDER_PRESETS.map((p) => (
                    <Pressable
                      key={p}
                      accessibilityRole="button"
                      accessibilityState={{ selected: ladderText === p }}
                      onPress={() => setLadderText(p)}
                      style={[styles.chip, ladderText === p && styles.chipOn]}
                    >
                      <Text style={[styles.chipText, fonts.strong, ladderText === p && { color: redesignColors.ink }]}>{p}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  style={[styles.textInput, fonts.strong]}
                  value={ladderText}
                  onChangeText={setLadderText}
                  placeholder="e.g. 21-15-9"
                  placeholderTextColor={redesignColors.textMuted}
                  keyboardType="numbers-and-punctuation"
                />
              </View>
            )}

            {info?.perExerciseReps && (
              <>
                <Text style={[styles.sectionLabel, fonts.strong]}>
                  {format === "emom" ? "Reps each minute" : format === "rft" || format === "amrap" ? "Reps per round" : "Reps"}
                </Text>
                {items.map((it, i) => {
                  const timed = isTimed(exercises.find((e) => e.id === it.exerciseId), format);
                  return (
                    <View key={it.exerciseId} style={styles.settingRow}>
                      <Text style={[styles.settingLabel, fonts.strong, { flex: 1 }]} numberOfLines={2}>
                        {nameOf(it.exerciseId)}
                      </Text>
                      <Stepper
                        value={it.reps}
                        onChange={(n) => updateReps(i, n)}
                        step={timed ? 5 : 1}
                        max={timed && format === "emom" ? 55 : 999}
                        unit={timed ? "sec" : "reps"}
                      />
                    </View>
                  );
                })}
              </>
            )}

            {format === "tabata" && (
              <Text style={[styles.muted, fonts.body]}>Tabata is timed: do as many reps as you can in each 20 seconds.</Text>
            )}

            <View style={styles.summary}>
              <Text style={[styles.summaryTitle, fonts.display]}>{describeConfig(config)}</Text>
              <Text style={[styles.summaryText, fonts.body]}>{summary}</Text>
              <Text style={[styles.summaryText, fonts.body]}>{items.map((it) => nameOf(it.exerciseId)).join(" → ")}</Text>
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button title="Discard" variant="danger" onPress={handleDiscard} style={styles.footerBtn} textStyle={fonts.strong} />
        <Button
          title={step === "details" ? "Start workout" : "Next"}
          onPress={handleNext}
          disabled={!canNext}
          style={[styles.footerBtn, redesignButtons.primary]}
          textStyle={[redesignButtons.primaryText, fonts.strong]}
        />
      </View>

      <ExercisePicker
        visible={pickerOpen}
        exercises={exercises}
        excludeIds={items.map((it) => it.exerciseId)}
        onSelect={(ex) => {
          addItem(ex.id);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl, maxWidth: 760, width: "100%", alignSelf: "center" },
  progressRow: { flexDirection: "row", gap: 6 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: redesignColors.line },
  progressOn: { backgroundColor: redesignColors.yellow },
  backLink: { minHeight: 32, justifyContent: "center", alignSelf: "flex-start", marginBottom: -spacing.sm },
  backText: { color: redesignColors.textMuted, fontSize: 16 },
  title: { color: redesignColors.text, fontSize: 32 },
  muted: { color: redesignColors.textMuted, fontSize: 15 },
  formatCard: { backgroundColor: redesignColors.paper, borderRadius: 18, padding: spacing.md, gap: 4, borderWidth: 3, borderColor: "transparent" },
  formatCardOn: { borderColor: redesignColors.yellow },
  formatHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  formatName: { color: redesignColors.ink, fontSize: 28 },
  formatStands: { color: redesignColors.ink, fontSize: 14, opacity: 0.7 },
  formatHow: { color: redesignColors.ink, fontSize: 15 },
  formatBest: { color: redesignColors.ink, fontSize: 14, opacity: 0.75 },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: redesignColors.inkDeep,
    borderRadius: 14,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: redesignColors.line,
  },
  thumb: { backgroundColor: redesignColors.paper, borderRadius: 8 },
  itemName: { flex: 1, color: redesignColors.text, fontSize: 16 },
  iconBtn: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  settingLabel: { flex: 1, color: redesignColors.text, fontSize: 17 },
  sectionLabel: { color: redesignColors.textMuted, fontSize: 14, letterSpacing: 1, textTransform: "uppercase", marginTop: spacing.sm },
  stepper: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: redesignColors.inkDeep,
    borderWidth: 1,
    borderColor: redesignColors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnText: { color: redesignColors.text, fontSize: 26, lineHeight: 30 },
  stepValue: { color: redesignColors.text, fontSize: 26, width: 60, flexGrow: 0, textAlign: "center", paddingVertical: 4 },
  stepUnit: { color: redesignColors.textMuted, fontSize: 13, width: 30, marginRight: 4 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: redesignColors.line },
  chipOn: { backgroundColor: redesignColors.yellow, borderColor: redesignColors.yellow },
  chipText: { color: redesignColors.text, fontSize: 14 },
  textInput: {
    color: redesignColors.text,
    fontSize: 18,
    borderWidth: 1,
    borderColor: redesignColors.line,
    borderRadius: 12,
    padding: 12,
    backgroundColor: redesignColors.inkDeep,
  },
  summary: { backgroundColor: redesignColors.paper, borderRadius: 18, padding: spacing.md, gap: 4, marginTop: spacing.sm },
  summaryTitle: { color: redesignColors.ink, fontSize: 26 },
  summaryText: { color: redesignColors.ink, fontSize: 15 },
  footer: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: redesignColors.line,
    backgroundColor: redesignColors.ink,
  },
  footerBtn: { flex: 1, minHeight: 56 },
});
