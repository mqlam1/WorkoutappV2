import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ActiveProgram } from "@/types";
import { getActiveProgram, setActiveProgram as persistActiveProgram } from "@/lib/storage";

interface ActiveProgramContextValue {
  program: ActiveProgram | null;
  loading: boolean;
  selectProgram: (planId: string, dayIndex?: number) => void;
  setDayIndex: (dayIndex: number) => void;
  clearProgram: () => void;
}

const ActiveProgramContext = createContext<ActiveProgramContextValue | null>(null);

export function ActiveProgramProvider({ children }: { children: React.ReactNode }) {
  const [program, setProgram] = useState<ActiveProgram | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getActiveProgram().then((p) => {
      setProgram(p);
      setLoading(false);
    });
  }, []);

  const selectProgram = (planId: string, dayIndex = 0) => {
    const next: ActiveProgram = { planId, dayIndex };
    setProgram(next);
    persistActiveProgram(next).catch(() => {});
  };

  const setDayIndex = (dayIndex: number) => {
    setProgram((prev) => {
      if (!prev) return prev;
      const next = { ...prev, dayIndex };
      persistActiveProgram(next).catch(() => {});
      return next;
    });
  };

  const clearProgram = () => {
    setProgram(null);
    persistActiveProgram(null).catch(() => {});
  };

  const value = useMemo(
    () => ({ program, loading, selectProgram, setDayIndex, clearProgram }),
    [program, loading]
  );

  return <ActiveProgramContext.Provider value={value}>{children}</ActiveProgramContext.Provider>;
}

export function useActiveProgram() {
  const ctx = useContext(ActiveProgramContext);
  if (!ctx) throw new Error("useActiveProgram must be used within ActiveProgramProvider");
  return ctx;
}
