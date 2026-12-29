import React, { createContext, useContext, useMemo, useRef, useState } from "react";
import { CircuitProtocol, PlanItem, SetEntry, WorkoutEntry, WorkoutSession } from "@/types";
import { makeId } from "@/lib/id";
import { toDateKey } from "@/lib/format";
import { saveSession } from "@/lib/storage";
import type { FreestyleConfig } from "@/lib/formats";

interface ActiveWorkoutContextValue {
  session: WorkoutSession | null;
  timerStarted: boolean;
  circuit: CircuitProtocol | null;
  freestyle: FreestyleConfig | null;
  startWorkout: (
    planItems?: PlanItem[],
    onComplete?: () => void,
    circuit?: CircuitProtocol,
    notes?: string,
    freestyle?: FreestyleConfig
  ) => void;
  beginTimer: () => void;
  addExercise: (exerciseId: string) => void;
  addSet: (exerciseId: string, set: Omit<SetEntry, "id" | "completedAt">) => void;
  // Targets one specific entry by its own id rather than by exerciseId — for
  // plans (like Foundations' Day 5/12/18) that repeat the same exercise
  // twice in one day's circuit, addSet's exerciseId match would log every
  // set to BOTH of that exercise's entries at once.
  addSetToEntry: (entryId: string, set: Omit<SetEntry, "id" | "completedAt">) => void;
  removeSet: (exerciseId: string, setId: string) => void;
  removeExercise: (exerciseId: string) => void;
  finishWorkout: (extraNotes?: string) => Promise<void>;
  cancelWorkout: () => void;
}

const ActiveWorkoutContext = createContext<ActiveWorkoutContextValue | null>(null);

export function ActiveWorkoutProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [timerStarted, setTimerStarted] = useState(false);
  const [circuit, setCircuit] = useState<CircuitProtocol | null>(null);
  const [freestyle, setFreestyle] = useState<FreestyleConfig | null>(null);
  const onCompleteRef = useRef<(() => void) | null>(null);

  const startWorkout = (
    planItems?: PlanItem[],
    onComplete?: () => void,
    circuitConfig?: CircuitProtocol,
    notes?: string,
    freestyleConfig?: FreestyleConfig
  ) => {
    const entries: WorkoutEntry[] = (planItems ?? []).map((item) => ({
      id: makeId(),
      exerciseId: item.exerciseId,
      sets: [],
    }));
    onCompleteRef.current = onComplete ?? null;
    setTimerStarted(false);
    setCircuit(circuitConfig ?? null);
    setFreestyle(freestyleConfig ?? null);
    setSession({
      id: makeId(),
      date: toDateKey(),
      startedAt: Date.now(),
      entries,
      notes,
      updatedAt: Date.now(),
    });
  };

  const beginTimer = () => {
    setTimerStarted(true);
    setSession((prev) => (prev ? { ...prev, startedAt: Date.now() } : prev));
  };

  const addExercise = (exerciseId: string) => {
    setSession((prev) => {
      if (!prev) return prev;
      if (prev.entries.some((e) => e.exerciseId === exerciseId)) return prev;
      return {
        ...prev,
        entries: [...prev.entries, { id: makeId(), exerciseId, sets: [] }],
        updatedAt: Date.now(),
      };
    });
  };

  const removeExercise = (exerciseId: string) => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        entries: prev.entries.filter((e) => e.exerciseId !== exerciseId),
        updatedAt: Date.now(),
      };
    });
  };

  const addSet = (exerciseId: string, set: Omit<SetEntry, "id" | "completedAt">) => {
    setSession((prev) => {
      if (!prev) return prev;
      const entries = prev.entries.some((e) => e.exerciseId === exerciseId)
        ? prev.entries
        : [...prev.entries, { id: makeId(), exerciseId, sets: [] }];
      return {
        ...prev,
        entries: entries.map((e) =>
          e.exerciseId === exerciseId
            ? { ...e, sets: [...e.sets, { ...set, id: makeId(), completedAt: Date.now() }] }
            : e
        ),
        updatedAt: Date.now(),
      };
    });
  };

  const addSetToEntry = (entryId: string, set: Omit<SetEntry, "id" | "completedAt">) => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        entries: prev.entries.map((e) =>
          e.id === entryId ? { ...e, sets: [...e.sets, { ...set, id: makeId(), completedAt: Date.now() }] } : e
        ),
        updatedAt: Date.now(),
      };
    });
  };

  const removeSet = (exerciseId: string, setId: string) => {
    setSession((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        entries: prev.entries.map((e) =>
          e.exerciseId === exerciseId ? { ...e, sets: e.sets.filter((s) => s.id !== setId) } : e
        ),
        updatedAt: Date.now(),
      };
    });
  };

  const finishWorkout = React.useCallback(async (extraNotes?: string) => {
    if (!session) return;
    const notes = [session.notes, extraNotes].filter(Boolean).join(" · ") || undefined;
    const nonEmpty = { ...session, notes, entries: session.entries.filter((e) => e.sets.length > 0) };
    if (nonEmpty.entries.length > 0) {
      await saveSession({ ...nonEmpty, endedAt: Date.now(), updatedAt: Date.now() });
      onCompleteRef.current?.();
    }
    onCompleteRef.current = null;
    setTimerStarted(false);
    setCircuit(null);
    setFreestyle(null);
    setSession(null);
  }, [session]);

  const cancelWorkout = () => {
    onCompleteRef.current = null;
    setTimerStarted(false);
    setCircuit(null);
    setFreestyle(null);
    setSession(null);
  };

  const value = useMemo(
    () => ({
      session,
      timerStarted,
      circuit,
      freestyle,
      startWorkout,
      beginTimer,
      addExercise,
      addSet,
      addSetToEntry,
      removeSet,
      removeExercise,
      finishWorkout,
      cancelWorkout,
    }),
    [session, timerStarted, circuit, freestyle, finishWorkout]
  );

  return <ActiveWorkoutContext.Provider value={value}>{children}</ActiveWorkoutContext.Provider>;
}

// Which screen an in-progress workout lives on.
export function activeWorkoutRoute(circuit: CircuitProtocol | null, freestyle: FreestyleConfig | null) {
  if (freestyle) return "/freestyle-run" as const;
  return circuit ? ("/circuit-timer" as const) : ("/active-workout" as const);
}

export function useActiveWorkout() {
  const ctx = useContext(ActiveWorkoutContext);
  if (!ctx) throw new Error("useActiveWorkout must be used within ActiveWorkoutProvider");
  return ctx;
}
