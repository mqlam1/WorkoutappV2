import { WorkoutSession } from "@/types";
import { ChartPoint } from "@/components/Charts";
import { toDateKey } from "@/lib/format";

function shortDate(iso: string) {
  const [, m, d] = iso.split("-");
  return `${m}/${d}`;
}

export function totalVolumeByDay(sessions: WorkoutSession[], limit = 14): ChartPoint[] {
  const byDate = new Map<string, number>();
  for (const s of sessions) {
    let vol = 0;
    for (const e of s.entries) {
      for (const set of e.sets) {
        if (set.reps && set.weightKg) vol += set.reps * set.weightKg;
      }
    }
    byDate.set(s.date, (byDate.get(s.date) ?? 0) + vol);
  }
  return [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-limit)
    .map(([date, value]) => ({ label: shortDate(date), value: Math.round(value) }));
}

export function metricForExercise(
  sessions: WorkoutSession[],
  exerciseId: string,
  metric: "reps" | "weightKg" | "durationSec" | "rounds",
  agg: "sum" | "max" = "sum",
  limit = 14
): ChartPoint[] {
  const byDate = new Map<string, number>();
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date));
  for (const s of sorted) {
    for (const e of s.entries) {
      if (e.exerciseId !== exerciseId) continue;
      for (const set of e.sets) {
        const v = set[metric];
        if (v == null) continue;
        const prev = byDate.get(s.date);
        if (prev == null) byDate.set(s.date, v);
        else byDate.set(s.date, agg === "max" ? Math.max(prev, v) : prev + v);
      }
    }
  }
  return [...byDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-limit)
    .map(([date, value]) => ({ label: shortDate(date), value: Math.round(value * 10) / 10 }));
}

export function currentStreakDays(sessions: WorkoutSession[]): number {
  const dates = new Set(sessions.map((s) => s.date));
  let streak = 0;
  const cursor = new Date();
  // Allow today to be "not yet logged" without breaking the streak.
  if (!dates.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (dates.has(toDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function totalSetsLogged(sessions: WorkoutSession[]): number {
  return sessions.reduce((sum, s) => sum + s.entries.reduce((a, e) => a + e.sets.length, 0), 0);
}
