import React, { useEffect, useState } from "react";
import { Image, View } from "react-native";
import type { Demo } from "@/lib/moves";

export interface PlayerProps { demo: Demo; playing: boolean; speed: number; progress?: number }

// Native fallback uses the original 30fps frame timing with one local texture.
export function DemoPlayer({ demo, playing, speed, progress }: PlayerProps) {
  const [freeFrame, setFrame] = useState(0);
  const [width, setWidth] = useState(0);
  const controlled = progress !== undefined;
  const frame = controlled ? Math.floor(progress * demo.frames) : freeFrame;
  useEffect(() => {
    if (controlled || !playing) return;
    const timer = setInterval(() => setFrame(n => (n + 1) % demo.frames), 1000 / (30 * speed));
    return () => clearInterval(timer);
  }, [playing, speed, demo, controlled]);
  const height = width / demo.aspect;
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)}
      style={{ width: "100%", aspectRatio: demo.aspect, overflow: "hidden" }}>
      {width > 0 && <Image source={demo.sheet} resizeMode="stretch" fadeDuration={0}
        style={{ position: "absolute", width: width * demo.columns, height: height * demo.rows,
          left: -(frame % demo.columns) * width, top: -Math.floor(frame / demo.columns) * height }} />}
    </View>
  );
}
