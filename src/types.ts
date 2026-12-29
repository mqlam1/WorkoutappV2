export type ExerciseField = "reps" | "weight" | "duration" | "rounds";

export type ExerciseCategory = "bodyweight" | "kettlebell" | "cardio" | "boxing";

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  fields: ExerciseField[];
  custom?: boolean;
}

export interface SetEntry {
  id: string;
  reps?: number;
  weightKg?: number;
  durationSec?: number;
  rounds?: number;
  completedAt: number;
}

export interface WorkoutEntry {
  id: string;
  exerciseId: string;
  sets: SetEntry[];
}

export interface WorkoutSession {
  id: string;
  date: string; // YYYY-MM-DD
  startedAt: number;
  endedAt?: number;
  entries: WorkoutEntry[];
  notes?: string;
  updatedAt: number;
  synced?: boolean;
}

export interface PlanItem {
  exerciseId: string;
  targetSets?: number;
  targetReps?: number;
  targetDurationSec?: number;
  notes?: string;
}

export interface CircuitProtocol {
  workSec: number;
  restSec: number;
  roundRestSec: number;
  rounds: number;
  warmupSec?: number;
}

export interface PlanDay {
  id: string;
  name: string;
  items: PlanItem[];
  circuit?: CircuitProtocol;
}

export type PlanLevel = "beginner" | "intermediate" | "advanced";

export interface WorkoutPlan {
  id: string;
  name: string;
  description?: string;
  // Short motivational line shown on the program's own page, under the
  // description — a program's "voice," distinct from its mechanics.
  quote?: string;
  level?: PlanLevel;
  days: PlanDay[];
  builtIn?: boolean;
  updatedAt: number;
  synced?: boolean;
}

export interface ActiveProgram {
  planId: string;
  dayIndex: number; // index into plan.days for the next day to do
}
