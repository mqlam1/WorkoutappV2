import React, { useCallback } from "react";
import { View, Text, StyleSheet, ScrollView, Pressable } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Button } from "@/components/Button";
import { demos } from "@/lib/moves";
import { ExerciseSketch } from "@/components/ExerciseSketch";
import { useSessions } from "@/hooks/useSessions";
import { usePlans } from "@/hooks/usePlans";
import { useActiveProgram } from "@/store/activeProgram";
import { useActiveWorkout } from "@/store/activeWorkout";
import { useElapsed } from "@/hooks/useElapsed";
import { currentStreakDays } from "@/lib/stats";
import { dayDurationSec } from "@/lib/plans";
import { redesignColors, useRedesignFonts } from "@/redesign";
import { spacing } from "@/theme";

const DAYS_PER_ROW = 7;

export default function HomeScreen() {
  const { sessions, refresh } = useSessions();
  const { plans, refresh: refreshPlans } = usePlans();
  const { program } = useActiveProgram();
  const { session, circuit, startWorkout } = useActiveWorkout();
  const elapsed = useElapsed(session?.startedAt ?? null);
  const insets = useSafeAreaInsets();
  const fonts = useRedesignFonts();

  useFocusEffect(
    useCallback(() => {
      refresh();
      refreshPlans();
    }, [refresh, refreshPlans])
  );

  const streak = currentStreakDays(sessions);

  const activePlan = program ? plans.find((p) => p.id === program.planId) : undefined;
  const nextDayIndex = program?.dayIndex ?? 0;
  const nextDay = activePlan ? activePlan.days[nextDayIndex] : undefined;

  const beginSession = (
    planItems: Parameters<typeof startWorkout>[0],
    onComplete?: () => void,
    dayCircuit?: NonNullable<typeof nextDay>["circuit"],
    notes?: string
  ) => {
    startWorkout(planItems, onComplete, dayCircuit, notes);
    router.push(dayCircuit ? "/circuit-timer" : "/active-workout");
  };

  const handleFreestyle = async () => {
    if (session) {
      router.push(circuit ? "/circuit-timer" : "/active-workout");
      return;
    }
    beginSession(undefined);
  };

  // Program progress as rows of boxes, one per day, padded so the last row's
  // boxes keep the same width as the others.
  const dayCount = activePlan?.days.length ?? 0;
  const dayRows = Array.from({ length: Math.ceil(dayCount / DAYS_PER_ROW) }, (_, row) =>
    Array.from({ length: DAYS_PER_ROW }, (_, column) => row * DAYS_PER_ROW + column)
  );

  const oneOffs: {
    title: string;
    detail: string;
    icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
    onPress: () => void;
  }[] = [
    { title: "Freestyle", detail: "Log any exercise and sets", icon: "pencil-outline", onPress: handleFreestyle },
    { title: "Burpee pacer", detail: "Hold a steady beep pace", icon: "metronome", onPress: () => router.push("/pacer") },
    {
      title: "Shadow boxing",
      detail: "Timed 3-minute rounds",
      icon: "boxing-glove",
      onPress: () => router.push("/shadow-boxing"),
    },
  ];

  const primaryButton = (title: string, onPress: () => void) => (
    <Button title={title} onPress={onPress} style={styles.cardButton} textStyle={[styles.cardButtonText, fonts.strong]} />
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, fonts.display]}>Lockdown Fit</Text>
        <Text style={[styles.streak, fonts.body]}>{streak > 0 ? `${streak}-day streak` : "No streak yet"}</Text>
      </View>

      <Pressable style={[styles.card, styles.cardBody, { backgroundColor: redesignColors.inkDeep }]} accessibilityRole="button" onPress={() => router.push("/movements")}>
        <Text style={[styles.cardTitle, fonts.display, { color: redesignColors.yellow }]}>Movement Library  →</Text>
        <Text style={[styles.cardDetail, fonts.body, { color: redesignColors.textMuted }]}>{demos.length} exercise demos · Full and half speed</Text>
      </Pressable>

      {session ? (
        <View style={[styles.card, styles.cardBody]}>
          <Text style={[styles.cardTitle, fonts.display]}>Workout in progress</Text>
          <Text style={[styles.cardDetail, fonts.body]}>
            {session.entries.length} exercise{session.entries.length === 1 ? "" : "s"} · {elapsed.formatted} elapsed
          </Text>
          {primaryButton("Resume workout", () => router.push(circuit ? "/circuit-timer" : "/active-workout"))}
        </View>
      ) : activePlan && nextDay ? (
        <View style={styles.card}>
          <ExerciseSketch exerciseId={nextDay.items[0]?.exerciseId ?? ""} style={styles.hero} />
          <View style={styles.cardBody}>
            <View style={styles.dayRow}>
              <View style={styles.dayNames}>
                <Text style={[styles.dayName, fonts.display]}>{nextDay.name}</Text>
                <Text style={[styles.cardDetail, fonts.body]}>{activePlan.name}</Text>
              </View>
              <Text style={[styles.cardDetail, fonts.body]}>{Math.round(dayDurationSec(nextDay) / 60)} min</Text>
            </View>
            <View
              style={styles.progress}
              accessible
              accessibilityLabel={`Day ${nextDayIndex + 1} of ${dayCount} is next`}
            >
              {dayRows.map((row) => (
                <View key={row[0]} style={styles.progressRow}>
                  {row.map((i) => (
                    <View
                      key={i}
                      style={[
                        styles.progressBox,
                        i >= dayCount && styles.progressEmpty,
                        i < nextDayIndex && styles.progressDone,
                        i === nextDayIndex && styles.progressNext,
                      ]}
                    />
                  ))}
                </View>
              ))}
            </View>
            {primaryButton(`View ${nextDay.name}`, () => router.push(`/day/${activePlan.id}/${nextDayIndex}`))}
            <Pressable
              style={styles.changeProgram}
              onPress={() => router.push("/(tabs)/plans")}
              accessibilityRole="button"
            >
              <Text style={[styles.cardDetail, styles.link, fonts.strong]}>Change program</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={[styles.card, styles.cardBody]}>
          <Text style={[styles.cardTitle, fonts.display]}>No program yet</Text>
          <Text style={[styles.cardDetail, fonts.body]}>Pick a program and follow it day by day.</Text>
          {primaryButton("Choose a program", () => router.push("/(tabs)/plans"))}
        </View>
      )}

      {!session && (
        <View>
          <Text style={[styles.sectionTitle, fonts.display]}>One-off workouts</Text>
          {oneOffs.map((item, i) => (
            <Pressable
              key={item.title}
              style={({ pressed }) => [
                styles.row,
                i < oneOffs.length - 1 && styles.rowDivider,
                pressed && styles.rowPressed,
              ]}
              onPress={item.onPress}
              accessibilityRole="button"
            >
              <View style={styles.rowIcon}>
                <MaterialCommunityIcons name={item.icon} size={28} color={redesignColors.ink} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.rowTitle, fonts.strong]}>{item.title}</Text>
                <Text style={[styles.rowDetail, fonts.body]}>{item.detail}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={26} color={redesignColors.yellow} />
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: redesignColors.ink },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  title: { color: redesignColors.text, fontSize: 34 },
  streak: { color: redesignColors.textMuted, fontSize: 15 },
  card: { backgroundColor: redesignColors.paper, borderRadius: 20, overflow: "hidden" },
  cardBody: { padding: spacing.md, gap: 12 },
  cardTitle: { color: redesignColors.ink, fontSize: 30 },
  cardDetail: { color: redesignColors.ink, fontSize: 15 },
  hero: { width: "100%", height: 170, borderRadius: 0, backgroundColor: redesignColors.paper },
  dayRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
  dayNames: { flex: 1 },
  dayName: { color: redesignColors.ink, fontSize: 44 },
  progress: { gap: 5 },
  progressRow: { flexDirection: "row", gap: 5 },
  progressBox: {
    flex: 1,
    height: 12,
    borderRadius: 2,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: redesignColors.trackOnPaper,
  },
  progressEmpty: { backgroundColor: "transparent" },
  progressDone: { backgroundColor: redesignColors.ink },
  progressNext: { backgroundColor: redesignColors.yellow, borderColor: redesignColors.ink },
  cardButton: { backgroundColor: redesignColors.ink, minHeight: 52 },
  cardButtonText: { color: redesignColors.yellow, fontSize: 17 },
  changeProgram: { minHeight: 44, alignItems: "center", justifyContent: "center", marginBottom: -spacing.sm },
  link: { textDecorationLine: "underline" },
  sectionTitle: { color: redesignColors.text, fontSize: 24, marginBottom: spacing.xs },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: redesignColors.line },
  rowPressed: { opacity: 0.7 },
  rowIcon: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: redesignColors.paper,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: { flex: 1 },
  rowTitle: { color: redesignColors.text, fontSize: 18 },
  rowDetail: { color: redesignColors.textMuted, fontSize: 14 },
});
