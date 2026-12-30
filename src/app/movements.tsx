import React, { useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { DEMO_SPEED, demoFor, demos } from "@/lib/moves";
import { DemoPlayer } from "@/components/DemoPlayer";
import { colors } from "@/theme";
import { useRedesignFonts } from "@/redesign";

export default function Movements() {
  // single=1 shows only the requested exercise (e.g. "Watch" on a program
  // day), without the list of every other demo.
  const { id, single } = useLocalSearchParams<{ id?: string; single?: string }>();
  const only = single === "1" && !!demoFor(id);
  const [current, select] = useState(demoFor(id) ?? demos[0]);
  const [playing, play] = useState(true);
  const [speed, setSpeed] = useState(DEMO_SPEED);
  const fonts = useRedesignFonts();
  return (
    // The player is a sticky header: picking a demo far down the list keeps
    // the chosen video in view instead of playing off-screen above.
    <ScrollView contentContainerStyle={styles.body} stickyHeaderIndices={[0]}>
      <View style={styles.header}>
      {only && <Stack.Screen options={{ title: "Watch" }} />}
      <View style={styles.row}>
        <Text style={[fonts.display, styles.title]}>{current.name}</Text>
        <Text style={styles.detail}>{Number((current.frames / (30 * DEMO_SPEED)).toFixed(2))} s / {current.loopLabel ?? "rep"}</Text>
      </View>
      <View style={styles.stage}>
        <View style={{ width: "100%", maxWidth: current.aspect * 330 }}>
          <DemoPlayer key={current.id} demo={current} playing={playing} speed={speed} />
        </View>
      </View>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" style={styles.control} onPress={() => play(!playing)}>
          <Text style={styles.action}>{playing ? "Pause" : "Play"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.control} onPress={() => setSpeed(speed === DEMO_SPEED ? DEMO_SPEED / 2 : DEMO_SPEED)}>
          <Text style={styles.action}>{speed === DEMO_SPEED ? "Half speed" : "Full speed"}</Text>
        </Pressable>
      </View>
      </View>
      {!only && <Text style={[styles.detail, { marginTop: 12 }]}>EXERCISES</Text>}
      {!only && demos.map(demo => (
        <Pressable key={demo.id} accessibilityRole="button" accessibilityState={{ selected: demo === current }}
          style={[styles.item, demo === current && { borderColor: colors.primary }]}
          onPress={() => { select(demo); play(true); }}>
          <Image source={demo.still} resizeMode="contain" style={styles.thumb} />
          <Text style={[fonts.strong, styles.label, demo === current && { color: colors.primary }]}>{demo.name}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  body: { padding: 16, paddingBottom: 50, gap: 10, maxWidth: 760, width: "100%", alignSelf: "center" },
  header: { gap: 10, backgroundColor: colors.bg, paddingBottom: 10 },
  row: { flexDirection: "row", gap: 12, alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 30, color: colors.text, flexShrink: 1 },
  detail: { fontSize: 13, color: colors.textMuted, letterSpacing: 1 },
  stage: { alignItems: "center", justifyContent: "center", backgroundColor: "#090b0f", overflow: "hidden", borderRadius: 16 },
  control: { flex: 1, backgroundColor: colors.primaryMuted, alignItems: "center", padding: 14, borderRadius: 14 },
  action: { color: colors.primary, fontWeight: "700" },
  item: { flexDirection: "row", borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgElevated, alignItems: "center", gap: 16, overflow: "hidden" },
  label: { fontSize: 17, color: colors.text, flexShrink: 1 },
  thumb: { width: 98, height: 62, backgroundColor: "#090b0f" },
});
