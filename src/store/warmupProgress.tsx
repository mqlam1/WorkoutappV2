import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

interface WarmupProgressContextValue {
  isDone: (dayKey: string) => boolean;
  markDone: (dayKey: string) => void;
}

const WarmupProgressContext = createContext<WarmupProgressContextValue | null>(null);

// Warmup now runs on its own screen, separate from the day it belongs to, so
// "has this day's warmup been done" has to live above both screens rather
// than as state owned by either one. In-memory only — resets on app
// restart, same as before when it was just local state on the day screen.
export function WarmupProgressProvider({ children }: { children: React.ReactNode }) {
  const [done, setDone] = useState<Record<string, true>>({});

  const isDone = useCallback((dayKey: string) => !!done[dayKey], [done]);
  const markDone = useCallback((dayKey: string) => {
    setDone((prev) => (prev[dayKey] ? prev : { ...prev, [dayKey]: true }));
  }, []);

  const value = useMemo(() => ({ isDone, markDone }), [isDone, markDone]);

  return <WarmupProgressContext.Provider value={value}>{children}</WarmupProgressContext.Provider>;
}

export function useWarmupProgress() {
  const ctx = useContext(WarmupProgressContext);
  if (!ctx) throw new Error("useWarmupProgress must be used within WarmupProgressProvider");
  return ctx;
}

export function warmupDayKey(planId: string, dayIndex: number) {
  return `${planId}:${dayIndex}`;
}
