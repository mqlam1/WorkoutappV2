import React from "react";
import { Image, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { exerciseSketch } from "@/lib/exerciseSketches";
import { radius } from "@/theme";

import { DEMO_SPEED, demoFor } from "@/lib/moves";
import { DemoPlayer } from "./DemoPlayer";

interface Props {
  exerciseId: string;
  size?: number;
  animate?: boolean;
  playing?: boolean;
  pace?: number;
  elapsed?: number;
  // Overrides the default square frame, e.g. for a full-width panel.
  style?: StyleProp<ViewStyle>;
}

// Renders nothing when this exercise has no sketch — callers don't need to check first.
export function ExerciseSketch({ exerciseId, size = 230, style, animate, playing = true, pace, elapsed }: Props) {
  const demo = demoFor(exerciseId);
  const source = demo?.still ?? exerciseSketch(exerciseId);
  if (!source) return null;
  return (
    <View style={[styles.frame, { width: size, height: size }, style, demo && { backgroundColor: "#090b0f", justifyContent: "center", alignItems: "center" }]}>
      {demo && animate ? (
        <View style={{ width: "100%", maxWidth: size * demo.aspect }}>
          <DemoPlayer key={exerciseId} demo={demo} playing={playing}
            speed={pace ? demo.frames / (30 * pace) : DEMO_SPEED}
            progress={pace && elapsed !== undefined ? (elapsed % pace) / pace : undefined} />
        </View>
      ) : <Image source={source} style={styles.image} resizeMode="contain" />}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.md,
    overflow: "hidden",
    backgroundColor: "#F3E9D8",
  },
  image: { width: "100%", height: "100%" },
});
