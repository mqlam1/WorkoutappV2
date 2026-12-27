import React, { useEffect, useMemo } from "react";
import { Animated, StyleSheet, View, useWindowDimensions } from "react-native";

const COLORS = ["#FFD60A", "#FF375F", "#64D2FF", "#30D158", "#BF5AF2", "#FF9F0A", "#FFFFFF"];
const PIECE_COUNT = 40;

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

interface Piece {
  x: number;
  delay: number;
  duration: number;
  rotateStart: number;
  rotateEnd: number;
  drift: number;
  width: number;
  height: number;
  color: string;
  progress: Animated.Value;
}

// A one-shot confetti burst for workout-completion screens. Mount it
// conditionally (e.g. `{phase === "done" && <Confetti />}`) as a sibling
// of the screen's main content, not nested inside a sized wrapper — it
// uses StyleSheet.absoluteFill, which needs the nearest positioned
// ancestor to be the full screen to rain down correctly.
export function Confetti() {
  const { width, height } = useWindowDimensions();

  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: PIECE_COUNT }, () => ({
        x: randomBetween(0, width),
        delay: randomBetween(0, 300),
        duration: randomBetween(1800, 3000),
        rotateStart: randomBetween(0, 360),
        rotateEnd: randomBetween(360, 1080),
        drift: randomBetween(-70, 70),
        width: randomBetween(6, 10),
        height: randomBetween(10, 16),
        color: COLORS[Math.floor(randomBetween(0, COLORS.length))],
        progress: new Animated.Value(0),
      })),
    [width]
  );

  useEffect(() => {
    const animations = pieces.map((p) =>
      Animated.timing(p.progress, {
        toValue: 1,
        duration: p.duration,
        delay: p.delay,
        useNativeDriver: true,
      })
    );
    Animated.parallel(animations).start();
  }, [pieces]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.container]} pointerEvents="none">
      {pieces.map((p, i) => {
        const translateY = p.progress.interpolate({ inputRange: [0, 1], outputRange: [-30, height + 30] });
        const translateX = p.progress.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] });
        const rotate = p.progress.interpolate({
          inputRange: [0, 1],
          outputRange: [`${p.rotateStart}deg`, `${p.rotateEnd}deg`],
        });
        const opacity = p.progress.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] });
        return (
          <Animated.View
            key={i}
            style={[
              styles.piece,
              {
                left: p.x,
                width: p.width,
                height: p.height,
                backgroundColor: p.color,
                opacity,
                transform: [{ translateY }, { translateX }, { rotate }],
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { zIndex: 1000, elevation: 1000 },
  piece: { position: "absolute", top: 0, borderRadius: 2 },
});
