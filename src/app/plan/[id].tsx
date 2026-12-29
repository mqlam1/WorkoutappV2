import React, { useCallback } from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useLocalSearchParams, router, useFocusEffect } from "expo-router";
import { Button } from "@/components/Button";
import { usePlans } from "@/hooks/usePlans";
import { useActiveProgram } from "@/store/activeProgram";
import { useExerciseLibrary } from "@/store/exerciseLibrary";
import { redesignButtons, redesignColors, useRedesignFonts } from "@/redesign";
import { spacing } from "@/theme";
import { LEVEL_LABEL } from "@/lib/plans";

export default function PlanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { plans, refresh: refreshPlans } = usePlans();
  const { exercises } = useExerciseLibrary();
  const { program, selectProgram, clearProgram } = useActiveProgram();
  const fonts = useRedesignFonts();

  useFocusEffect(
    useCallback(() => {
      refreshPlans();
    }, [refreshPlans])
  );

  const plan = plans.find((p) => p.id === id);
  if (!plan) {
    return (
      <View style={styles.screen}>
        <Text style={styles.subtitle}>Plan not found.</Text>
      </View>
    );
  }

  const isActive = program?.planId === plan.id;

  const handleToggleActive = () => {
    if (isActive) clearProgram();
    else selectProgram(plan.id, 0);
  };

  // Usually every day shares one circuit; say it once up top instead of on all
  // the day cards.
  const circuit = plan.days[0]?.circuit;
  const sharedCircuit =
    circuit && plan.days.every((day) => JSON.stringify(day.circuit) === JSON.stringify(circuit)) ? circuit : null;
  const circuitText = (c: NonNullable<typeof circuit>) =>
    `${c.rounds} rounds · ${c.workSec}s work / ${c.restSec}s rest · ${c.roundRestSec}s between rounds`;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={[styles.title, fonts.display]}>{plan.name}</Text>
      {plan.level ? <Text style={[styles.circuit, fonts.strong]}>{LEVEL_LABEL[plan.level]}</Text> : null}
      {plan.description ? <Text style={[styles.subtitle, fonts.body]}>{plan.description}</Text> : null}
      {/* A program's description usually spells out the timing already. */}
      {sharedCircuit && !plan.description && (
        <Text style={[styles.circuit, fonts.strong]}>{circuitText(sharedCircuit)}</Text>
      )}

      <Button
        title={isActive ? "Following this program ✓ (stop)" : "Set as my program"}
        variant={isActive ? "ghost" : "primary"}
        onPress={handleToggleActive}
        style={isActive ? redesignButtons.outline : redesignButtons.primary}
        textStyle={[isActive ? redesignButtons.outlineText : redesignButtons.primaryText, fonts.strong]}
      />

      {plan.days.map((day, i) => {
        const isNextUp = isActive && program?.dayIndex === i;
        const textColor = { color: isNextUp ? redesignColors.ink : redesignColors.text };
        return (
          <View key={day.id} style={[styles.dayCard, isNextUp && styles.dayCardNext]}>
            <View style={styles.dayHeader}>
              <Text style={[styles.dayName, fonts.display, textColor]}>{day.name}</Text>
              {isNextUp && <Text style={[styles.nextBadge, fonts.strong]}>Up next</Text>}
            </View>
            {day.circuit && !sharedCircuit && (
              <Text style={[styles.item, fonts.strong, textColor]}>{circuitText(day.circuit)}</Text>
            )}
            {day.items.map((item, j) => {
              const name = exercises.find((e) => e.id === item.exerciseId)?.name ?? item.exerciseId;
              const target = day.circuit
                ? ""
                : [
                    item.targetSets ? `${item.targetSets} sets` : null,
                    item.targetReps ? `${item.targetReps} reps` : null,
                    item.targetDurationSec ? `${item.targetDurationSec}s` : null,
                  ]
                    .filter(Boolean)
                    .join(" × ");
              return (
                <View key={j}>
                  <Text style={[styles.item, fonts.body, textColor]}>
                    {target ? `${name}, ${target}` : name}
                  </Text>
                  {item.notes && <Text style={[styles.itemNotes, fonts.quote, textColor]}>{item.notes}</Text>}
                </View>
              );
            })}
            <Button
              title={`View ${day.name}`}
              variant="ghost"
              onPress={() => router.push(`/day/${plan.id}/${i}`)}
              style={[isNextUp ? styles.nextButton : redesignButtons.outline, styles.dayButton]}
              textStyle={[redesignButtons.outlineText, fonts.strong]}
            />
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  title: { color: redesignColors.text, fontSize: 48 },
  subtitle: { color: redesignColors.textMuted, fontSize: 15, lineHeight: 21 },
  circuit: { color: redesignColors.text, fontSize: 15 },
  dayCard: {
    gap: 6,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: redesignColors.line,
    backgroundColor: redesignColors.inkDeep,
  },
  dayCardNext: { backgroundColor: redesignColors.paper, borderColor: redesignColors.paper },
  dayHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  dayName: { fontSize: 30 },
  nextBadge: {
    color: redesignColors.ink,
    backgroundColor: redesignColors.yellow,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: "hidden",
  },
  item: { fontSize: 15 },
  itemNotes: { fontSize: 13, marginBottom: 2 },
  dayButton: { marginTop: spacing.sm, minHeight: 48 },
  nextButton: { backgroundColor: redesignColors.ink },
});
