// Hand-picked pencil-sketch illustrations for exercises that have one. Not every
// exercise in the library has a matching sketch yet — exerciseSketch() returns
// undefined for the rest, and callers should just omit the image in that case.
const SKETCHES: Record<string, ReturnType<typeof require>> = {
  "push-up": require("../../assets/exercises/push-up.png"),
  "diamond-push-up": require("../../assets/exercises/diamond-push-up.webp"),
  "decline-push-up": require("../../assets/exercises/decline-push-up.webp"),
  "sit-up": require("../../assets/exercises/sit-up.webp"),
  burpee: require("../../assets/exercises/burpee.webp"),
  "burpee-pacer": require("../../assets/exercises/burpee.webp"),
  "burpee-1-pump": require("../../assets/exercises/burpee.webp"),
  "burpee-1-pump-1-squat": require("../../assets/exercises/burpee.webp"),
  "burpee-2-pump": require("../../assets/exercises/burpee.webp"),
  "burpee-3-pump": require("../../assets/exercises/burpee.webp"),
  "burpee-navy-seal": require("../../assets/exercises/burpee.webp"),
  "jumping-jack": require("../../assets/exercises/jumping-jack.webp"),
  "pull-up": require("../../assets/exercises/pull-up.webp"),
  "chin-up": require("../../assets/exercises/chin-up.webp"),
  squat: require("../../assets/exercises/squat.webp"),
  "shadow-boxing": require("../../assets/exercises/shadow-boxing.webp"),
  "jump-rope": require("../../assets/exercises/jump-rope.webp"),
  "forward-lunge": require("../../assets/exercises/forward-lunge.webp"),
  "forward-right-lunge": require("../../assets/exercises/forward-right-lunge.webp"),
  superman: require("../../assets/exercises/superman.webp"),
  "v-up-hold": require("../../assets/exercises/v-up.webp"),
  "bench-dip": require("../../assets/exercises/bench-dip.webp"),
  dip: require("../../assets/exercises/bench-dip.webp"),
  "horizontal-pull-up": require("../../assets/exercises/bodyweight-curls.webp"),
  "leg-raise": require("../../assets/exercises/leg-raise.webp"),
  "aussie-pull-up": require("../../assets/exercises/aussie-pull-up.webp"),
};

export function exerciseSketch(exerciseId: string) {
  return SKETCHES[exerciseId];
}
