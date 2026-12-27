import React, { useEffect, useRef } from "react";
import { Asset } from "expo-asset";
import type { PlayerProps } from "./DemoPlayer";

export function DemoPlayer({ demo, playing, speed, progress }: PlayerProps) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.playbackRate = speed;
    if (playing) video.play().catch(() => { video.controls = true; });
    else video.pause();
  }, [demo, playing, speed]);
  // Keep the pacer aligned after a delayed start or a dropped frame.
  useEffect(() => {
    const video = ref.current;
    if (!video || progress === undefined || !Number.isFinite(video.duration)) return;
    const target = progress * video.duration;
    if (Math.abs(target - video.currentTime) > 0.1 * speed) video.currentTime = target;
  }, [progress, speed]);
  return <video ref={ref} src={Asset.fromModule(demo.video).uri} aria-label={demo.name}
    poster={Asset.fromModule(demo.still).uri} muted loop playsInline
    style={{ display: "block", width: "100%", aspectRatio: String(demo.aspect), objectFit: "contain" }} />;
}
