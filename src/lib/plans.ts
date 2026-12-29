import { CircuitProtocol, PlanDay, PlanLevel, WorkoutPlan } from "@/types";

export const LEVEL_LABEL: Record<PlanLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const FOUNDATIONS_CIRCUIT: CircuitProtocol = { workSec: 45, restSec: 20, roundRestSec: 60, rounds: 4, warmupSec: 300 };

export interface WarmupStep {
  exerciseId: string;
  durationSec: number;
  // Present for a rep-counted exercise ("5 reps"); absent for a timed one
  // (shadow boxing, squat holds, jump rope) that just runs for durationSec.
  reps?: number;
}

export const WARMUP_ROUNDS = 3;
export const WARMUP_REPS = 5;
export const WARMUP_TIMED_SEC = 20;
// Keeps a little slack under the 5-minute goal once the "get ready" lead-in
// and transitions between exercises are accounted for.
const WARMUP_TARGET_TOTAL_SEC = 270;

// Warmup timing is curated per exercise, independent of how that exercise is
// logged in the real workout — e.g. Squat is a timed AMAP move in the actual
// circuit, but easier to warm up for a handful of reps instead of 20 seconds.
const WARMUP_TIMED_EXERCISE_IDS = new Set(["shadow-boxing", "jump-rope", "jumping-jack"]);
function isTimedExercise(exerciseId: string): boolean {
  return WARMUP_TIMED_EXERCISE_IDS.has(exerciseId);
}

// Warmup mirrors that day's own exercises — 3 easy rounds through them, same
// movements as the workout to come, sized to land under 5 minutes. Rep-based
// exercises get 5 reps; the curated timed ones get a fixed 20 seconds instead,
// with the remaining budget split evenly across the rep-based ones.
export function buildDayWarmup(day: PlanDay): WarmupStep[] {
  if (day.items.length === 0) return [];
  const timed = day.items.map((item) => isTimedExercise(item.exerciseId));
  const timedCount = timed.filter(Boolean).length * WARMUP_ROUNDS;
  const repsCount = (day.items.length - timed.filter(Boolean).length) * WARMUP_ROUNDS;
  const remainingSec = WARMUP_TARGET_TOTAL_SEC - timedCount * WARMUP_TIMED_SEC;
  const repsStepSec = repsCount > 0 ? Math.max(10, Math.floor(remainingSec / repsCount)) : 0;

  const steps: WarmupStep[] = [];
  for (let round = 0; round < WARMUP_ROUNDS; round++) {
    day.items.forEach((item, i) => {
      if (timed[i]) {
        steps.push({ exerciseId: item.exerciseId, durationSec: WARMUP_TIMED_SEC });
      } else {
        steps.push({ exerciseId: item.exerciseId, durationSec: repsStepSec, reps: WARMUP_REPS });
      }
    });
  }
  return steps;
}

// Full time the circuit itself takes: every work and rest segment in every
// round, plus the rest between rounds — not just the work segments, which
// undercounts actual time by a lot (rest is often as long as work).
export function circuitDurationSec(circuit: CircuitProtocol, itemCount: number) {
  if (itemCount === 0) return 0;
  const perRound = itemCount * circuit.workSec + Math.max(itemCount - 1, 0) * circuit.restSec;
  return circuit.rounds * perRound + Math.max(circuit.rounds - 1, 0) * circuit.roundRestSec;
}

// Warmup plus workout.
export function dayDurationSec(day: PlanDay) {
  const warmupSec = buildDayWarmup(day).reduce((sum, step) => sum + step.durationSec, 0);
  return warmupSec + (day.circuit ? circuitDurationSec(day.circuit, day.items.length) : 0);
}

// Each entry is one day's 4 exercises; the AMAP circuit (45s work / 20s rest,
// 4 rounds, 60s between rounds) is identical across all 21 days.
const FOUNDATIONS_DAY_EXERCISES: string[][] = [
  ["push-up", "sit-up", "jumping-jack", "squat"], // Day 1
  ["chin-up", "forward-lunge", "diamond-push-up", "shadow-boxing"], // Day 2
  ["horizontal-pull-up", "leg-raise", "squat", "superman"], // Day 3
  ["decline-push-up", "v-up-hold", "burpee-1-pump", "bench-dip"], // Day 4
  ["sit-up", "shadow-boxing", "squat", "shadow-boxing"], // Day 5
  ["sit-up", "pull-up", "dip", "shadow-boxing"], // Day 6
  ["burpee-1-pump", "squat", "burpee-1-pump", "squat"], // Day 7
  ["push-up", "sit-up", "jumping-jack", "squat"], // Day 8
  ["chin-up", "forward-lunge", "diamond-push-up", "shadow-boxing"], // Day 9
  ["horizontal-pull-up", "leg-raise", "squat", "superman"], // Day 10
  ["decline-push-up", "v-up-hold", "burpee-1-pump", "bench-dip"], // Day 11
  ["sit-up", "shadow-boxing", "squat", "shadow-boxing"], // Day 12
  ["burpee-1-pump", "squat", "burpee-1-pump", "squat"], // Day 13
  ["push-up", "sit-up", "jumping-jack", "squat"], // Day 14
  ["chin-up", "forward-lunge", "diamond-push-up", "shadow-boxing"], // Day 15
  ["horizontal-pull-up", "leg-raise", "squat", "superman"], // Day 16
  ["decline-push-up", "v-up-hold", "burpee-1-pump", "bench-dip"], // Day 17
  ["sit-up", "shadow-boxing", "squat", "shadow-boxing"], // Day 18
  ["burpee-1-pump", "squat", "burpee-1-pump", "squat"], // Day 19
  ["push-up", "sit-up", "jumping-jack", "squat"], // Day 20
  ["chin-up", "forward-lunge", "diamond-push-up", "shadow-boxing"], // Day 21
];

const FOUNDATIONS_DAYS: PlanDay[] = FOUNDATIONS_DAY_EXERCISES.map((exerciseIds, i) => ({
  id: `bb-day-${i + 1}`,
  name: `Day ${i + 1}`,
  circuit: FOUNDATIONS_CIRCUIT,
  items: exerciseIds.map((exerciseId) => ({ exerciseId })),
}));

export const BUILT_IN_PLANS: WorkoutPlan[] = [
  {
    id: "plan-bodyweight-basics",
    name: "4X4",
    level: "intermediate",
    description:
      "45 sec of work (AMAP — do as many as you can) / 20 sec rest / 4 rounds / 60 sec rest between rounds.",
    quote:
      "Put on your shoes, take a breath and press start. Over the next 21 days, practice coming back to movement in a way that feels right for you. If you miss a day, take a breath and just press start.",
    builtIn: true,
    updatedAt: 0,
    days: FOUNDATIONS_DAYS,
  },
];
