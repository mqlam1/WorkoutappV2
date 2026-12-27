import { useEffect, useState } from "react";
import { formatDuration } from "@/lib/format";

// Ticks once a second and returns the elapsed time since `startedAt` as both
// seconds and a formatted "m:ss" string. Pass null to pause the ticking.
export function useElapsed(startedAt: number | null): { seconds: number; formatted: string } {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (startedAt == null) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [startedAt]);

  const seconds = startedAt == null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
  return { seconds, formatted: formatDuration(seconds) };
}
