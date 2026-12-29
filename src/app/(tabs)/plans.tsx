import React, { useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { usePlans } from "@/hooks/usePlans";
import { useActiveProgram } from "@/store/activeProgram";
import { redesignColors, useRedesignFonts } from "@/redesign";
import { spacing } from "@/theme";
import { LEVEL_LABEL } from "@/lib/plans";

export default function PlansScreen() {
  const { plans, refresh: refreshPlans } = usePlans();
  const { program } = useActiveProgram();
  const fonts = useRedesignFonts();

  useFocusEffect(
    useCallback(() => {
      refreshPlans();
    }, [refreshPlans])
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={[styles.subtitle, fonts.body]}>Pick a program and follow it day by day.</Text>
      {plans.map((plan) => {
        const isActive = program?.planId === plan.id;
        return (
          <Pressable
            key={plan.id}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            onPress={() => router.push(`/plan/${plan.id}`)}
            accessibilityRole="button"
          >
            <ExerciseSketch exerciseId={plan.days[0]?.items[0]?.exerciseId ?? ""} style={styles.hero} />
            <View style={styles.cardBody}>
              <View style={styles.cardHeader}>
                <Text style={[styles.planName, fonts.display]}>{plan.name}</Text>
                {isActive && <Text style={[styles.activeBadge, fonts.strong]}>Following</Text>}
              </View>
              {plan.description ? <Text style={[styles.planDesc, fonts.body]}>{plan.description}</Text> : null}
              {plan.quote ? <Text style={[styles.planQuote, fonts.quote]}>{`“${plan.quote}”`}</Text> : null}
              <Text style={[styles.planMeta, fonts.strong]}>
                {plan.days.length} day{plan.days.length === 1 ? "" : "s"}
                {plan.level ? ` · ${LEVEL_LABEL[plan.level]}` : ""}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  subtitle: { color: redesignColors.textMuted, fontSize: 16 },
  card: { backgroundColor: redesignColors.paper, borderRadius: 20, overflow: "hidden" },
  pressed: { opacity: 0.85 },
  hero: { width: "100%", height: 150, borderRadius: 0, backgroundColor: redesignColors.paper },
  cardBody: { padding: spacing.md, gap: spacing.sm },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  planName: { flex: 1, color: redesignColors.ink, fontSize: 36 },
  activeBadge: {
    color: redesignColors.yellow,
    backgroundColor: redesignColors.ink,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: "hidden",
  },
  planDesc: { color: redesignColors.ink, fontSize: 15, lineHeight: 21 },
  planQuote: { color: redesignColors.ink, fontSize: 15, lineHeight: 21 },
  planMeta: { color: redesignColors.ink, fontSize: 15 },
});
