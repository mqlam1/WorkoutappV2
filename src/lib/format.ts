import { format, isThisYear, parseISO } from "date-fns";
import { SetEntry } from "@/types";

// The calendar day in the phone's own time zone, as stored on a session. Not
// toISOString(), which gives the UTC day — already "tomorrow" on a US evening.
export function toDateKey(date: Date = new Date()): string {
  return format(date, "yyyy-MM-dd");
}

// "2026-11-29" → "Sun, Nov 29", with the year added for past years.
export function formatDate(isoDate: string): string {
  const date = parseISO(isoDate);
  return format(date, isThisYear(date) ? "EEE, MMM d" : "EEE, MMM d, yyyy");
}

export function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return m > 0 ? `${m}:${s.toString().padStart(2, "0")}` : `${s}s`;
}

export function formatSet(set: SetEntry): string {
  const parts: string[] = [];
  if (set.reps != null) parts.push(`${set.reps} reps`);
  if (set.weightKg != null) parts.push(`${set.weightKg}kg`);
  if (set.durationSec != null) parts.push(formatDuration(set.durationSec));
  if (set.rounds != null) parts.push(`${set.rounds} rounds`);
  return parts.join(" · ") || "Set logged";
}
