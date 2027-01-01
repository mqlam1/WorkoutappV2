import { Exercise } from "@/types";

export const BUILT_IN_EXERCISES: Exercise[] = [
  { id: "push-up", name: "Push-Up", category: "bodyweight", fields: ["reps"] },
  { id: "sit-up", name: "Sit-Up", category: "bodyweight", fields: ["reps"] },
  { id: "burpee", name: "Burpee", category: "bodyweight", fields: ["reps"] },
  { id: "burpee-pacer", name: "Burpee Pacer", category: "bodyweight", fields: ["reps"] },
  { id: "jumping-jack", name: "Jumping Jack", category: "cardio", fields: ["reps", "duration"] },
  { id: "pull-up", name: "Pull-Up", category: "bodyweight", fields: ["reps"] },
  { id: "aussie-pull-up", name: "Aussie Pull-Up", category: "bodyweight", fields: ["reps"] },
  { id: "bird-dog", name: "Bird Dog", category: "bodyweight", fields: ["reps"] },
  { id: "hip-switch", name: "90/90 Hip Switch", category: "bodyweight", fields: ["reps"] },
  { id: "squat", name: "Squat", category: "bodyweight", fields: ["duration", "rounds"] },
  { id: "shadow-boxing", name: "Shadow Boxing", category: "boxing", fields: ["duration", "rounds"] },
  { id: "jump-rope", name: "Jump Rope", category: "cardio", fields: ["duration", "rounds"] },
  { id: "chin-up", name: "Chin-Up", category: "bodyweight", fields: ["reps"] },
  { id: "forward-lunge", name: "Forward Left Lunge", category: "bodyweight", fields: ["reps"] },
  { id: "forward-right-lunge", name: "Forward Right Lunge", category: "bodyweight", fields: ["reps"] },
  { id: "diamond-push-up", name: "Diamond Push-Up", category: "bodyweight", fields: ["reps"] },
  { id: "horizontal-pull-up", name: "Bodyweight Curls", category: "bodyweight", fields: ["reps"] },
  { id: "leg-raise", name: "Leg Raise", category: "bodyweight", fields: ["reps"] },
  { id: "superman", name: "Superman", category: "bodyweight", fields: ["reps"] },
  { id: "decline-push-up", name: "Decline Push-Up", category: "bodyweight", fields: ["reps"] },
  { id: "v-up-hold", name: "V-Ups", category: "bodyweight", fields: ["reps"] },
  { id: "burpee-1-pump", name: "Burpee (1 Pump)", category: "bodyweight", fields: ["reps"] },
  { id: "burpee-1-pump-1-squat", name: "1 pump burpee w/ 1 squat", category: "bodyweight", fields: ["reps"] },
  { id: "burpee-2-pump", name: "Burpee (2 Pump)", category: "bodyweight", fields: ["reps"] },
  { id: "burpee-3-pump", name: "3 Pump Burpee", category: "bodyweight", fields: ["reps"] },
  { id: "burpee-navy-seal", name: "Navy Seal Burpee", category: "bodyweight", fields: ["reps"] },
  { id: "bench-dip", name: "Bench Dip", category: "bodyweight", fields: ["reps"] },
  { id: "dip", name: "Dips", category: "bodyweight", fields: ["reps"] },
  { id: "kettlebell-swing", name: "SwingKBFinal", category: "kettlebell", fields: ["reps"] },
];

export const CATEGORY_LABEL: Record<Exercise["category"], string> = {
  bodyweight: "Bodyweight",
  kettlebell: "Kettlebell",
  cardio: "Cardio",
  boxing: "Boxing",
};

export function exerciseById(exercises: Exercise[], id: string): Exercise | undefined {
  return exercises.find((e) => e.id === id);
}
