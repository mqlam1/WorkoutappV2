import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Exercise } from "@/types";
import { BUILT_IN_EXERCISES } from "@/lib/exercises";
import { addCustomExercise, deleteCustomExercise, getCustomExercises } from "@/lib/storage";
import { makeId } from "@/lib/id";

interface ExerciseLibraryContextValue {
  exercises: Exercise[];
  loading: boolean;
  createExercise: (input: Omit<Exercise, "id" | "custom">) => Promise<Exercise>;
  deleteExercise: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const ExerciseLibraryContext = createContext<ExerciseLibraryContextValue | null>(null);

export function ExerciseLibraryProvider({ children }: { children: React.ReactNode }) {
  const [custom, setCustom] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setCustom(await getCustomExercises());
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    getCustomExercises().then(items => {
      if (active) {
        setCustom(items);
        setLoading(false);
      }
    });
    return () => { active = false; };
  }, []);

  const createExercise = useCallback(
    async (input: Omit<Exercise, "id" | "custom">) => {
      const exercise: Exercise = { ...input, id: makeId(), custom: true };
      await addCustomExercise(exercise);
      await refresh();
      return exercise;
    },
    [refresh]
  );

  const deleteExercise = useCallback(
    async (id: string) => {
      await deleteCustomExercise(id);
      await refresh();
    },
    [refresh]
  );

  const value = useMemo(
    () => ({ exercises: [...BUILT_IN_EXERCISES, ...custom], loading, createExercise, deleteExercise, refresh }),
    [custom, loading, createExercise, deleteExercise, refresh]
  );

  return <ExerciseLibraryContext.Provider value={value}>{children}</ExerciseLibraryContext.Provider>;
}

export function useExerciseLibrary() {
  const ctx = useContext(ExerciseLibraryContext);
  if (!ctx) throw new Error("useExerciseLibrary must be used within ExerciseLibraryProvider");
  return ctx;
}
