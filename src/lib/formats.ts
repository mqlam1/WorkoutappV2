import { Exercise } from "@/types";

export type FormatId = "emom" | "amrap" | "rft" | "tabata" | "chipper" | "ladder";

export interface FormatInfo {
  id: FormatId;
  name: string;
  standsFor: string;
  how: string;
  bestFor: string;
  // Whether each exercise gets its own rep target (Tabata is timed, and a
  // ladder's reps come from its rep scheme).
  perExerciseReps: boolean;
  defaultReps: number;
}

export const FORMATS: FormatInfo[] = [
  {
    id: "emom",
    name: "EMOM",
    standsFor: "Every Minute on the Minute",
    how: "Do your reps at the start of every minute, then rest for what's left of that minute.",
    bestFor: "Skill practice, strength-endurance and built-in pacing.",
    perExerciseReps: true,
    defaultReps: 10,
  },
  {
    id: "amrap",
    name: "AMRAP",
    standsFor: "As Many Rounds As Possible",
    how: "Repeat the circuit as many times as you can before the timer runs out.",
    bestFor: "Stamina, mental grit and tracking measurable progress.",
    perExerciseReps: true,
    defaultReps: 10,
  },
  {
    id: "rft",
    name: "For Time",
    standsFor: "Rounds For Time",
    how: "Finish a fixed number of rounds as fast as you can.",
    bestFor: "Sprint conditioning and benchmarking your speed.",
    perExerciseReps: true,
    defaultReps: 10,
  },
  {
    id: "tabata",
    name: "Tabata",
    standsFor: "Named after Dr. Izumi Tabata",
    how: "20 seconds all-out, 10 seconds rest, for 8 rounds (4 minutes).",
    bestFor: "Maximum intensity in minimal time.",
    perExerciseReps: false,
    defaultReps: 0,
  },
  {
    id: "chipper",
    name: "Chipper",
    standsFor: "Chip away at a long list",
    how: "A long list of high-rep exercises, done once from top to bottom.",
    bestFor: "Muscular endurance and breaking up big sets.",
    perExerciseReps: true,
    defaultReps: 30,
  },
  {
    id: "ladder",
    name: "Ladder / Pyramid",
    standsFor: "Changing reps each round",
    how: "Reps change every round, e.g. 2-4-6-8 (ladder) or 21-15-9.",
    bestFor: "Piling up volume while managing fatigue.",
    perExerciseReps: false,
    defaultReps: 0,
  },
];

export const LADDER_PRESETS = ["21-15-9", "2-4-6-8-10", "1-2-3-4-5-4-3-2-1", "10-9-8-7-6-5-4-3-2-1"];

export interface FreestyleItem {
  exerciseId: string;
  reps: number; // seconds for exercises that are timed rather than counted
}

export interface FreestyleConfig {
  format: FormatId;
  items: FreestyleItem[];
  minutes: number; // EMOM length, AMRAP time cap
  rounds: number; // For Time rounds, Tabata intervals
  ladder: number[];
}

export const formatInfo = (id: FormatId) => FORMATS.find((f) => f.id === id)!;

// Exercises like Shadow Boxing are logged in seconds, not reps — except in
// AMRAP, where every exercise is counted in reps so a round reads consistently.
export const isTimed = (exercise: Exercise | undefined, format: FormatId | null) =>
  format !== "amrap" && !!exercise && !exercise.fields.includes("reps");

export function parseLadder(text: string): number[] {
  return text
    .split(/[^0-9]+/)
    .map(Number)
    .filter((n) => n > 0)
    .slice(0, 30);
}

// One line that describes the workout, used as the saved session's note.
export function describeConfig(config: FreestyleConfig): string {
  const name = formatInfo(config.format).name;
  switch (config.format) {
    case "emom":
      return `EMOM ${config.minutes} min`;
    case "amrap":
      return `AMRAP ${config.minutes} min`;
    case "rft":
      return `${config.rounds} rounds for time`;
    case "tabata":
      return `Tabata · ${config.rounds} rounds`;
    case "ladder":
      return `Ladder ${config.ladder.join("-")}`;
    default:
      return name;
  }
}

// Timed formats (EMOM, Tabata) run on a fixed schedule of segments.
export interface Segment {
  kind: "work" | "rest";
  sec: number;
  item: number; // index into config.items; for rest, the item that's up next
  label: string; // e.g. "Minute 3 of 10"
}

export function buildSchedule(config: FreestyleConfig): Segment[] {
  const n = config.items.length;
  if (n === 0) return [];
  if (config.format === "emom") {
    return Array.from({ length: config.minutes }, (_, m) => ({
      kind: "work" as const,
      sec: 60,
      item: m % n,
      label: `Minute ${m + 1} of ${config.minutes}`,
    }));
  }
  if (config.format === "tabata") {
    const out: Segment[] = [];
    for (let r = 0; r < config.rounds; r++) {
      const label = `Round ${r + 1} of ${config.rounds}`;
      out.push({ kind: "work", sec: 20, item: r % n, label });
      if (r < config.rounds - 1) out.push({ kind: "rest", sec: 10, item: (r + 1) % n, label });
    }
    return out;
  }
  return [];
}

// Task formats (AMRAP, For Time, Chipper, Ladder) are a list of steps the
// user ticks off one at a time. AMRAP repeats its circuit until time runs out.
export interface Step {
  item: number;
  reps: number;
  round: number; // 1-based
}

export function stepAt(config: FreestyleConfig, index: number): Step | null {
  const n = config.items.length;
  if (n === 0) return null;
  const item = index % n;
  const round = Math.floor(index / n) + 1;
  switch (config.format) {
    case "amrap":
      return { item, round, reps: config.items[item].reps };
    case "rft":
      return round <= config.rounds ? { item, round, reps: config.items[item].reps } : null;
    case "chipper":
      return round === 1 ? { item, round, reps: config.items[item].reps } : null;
    case "ladder":
      return round <= config.ladder.length ? { item, round, reps: config.ladder[round - 1] } : null;
    default:
      return null;
  }
}

export function totalSteps(config: FreestyleConfig): number | null {
  const n = config.items.length;
  if (config.format === "rft") return n * config.rounds;
  if (config.format === "chipper") return n;
  if (config.format === "ladder") return n * config.ladder.length;
  return null;
}

export function roundLabel(config: FreestyleConfig, round: number): string {
  if (config.format === "rft") return `Round ${round} of ${config.rounds}`;
  if (config.format === "ladder") return `Rung ${round} of ${config.ladder.length}`;
  if (config.format === "amrap") return `Round ${round}`;
  return "Chipper";
}
