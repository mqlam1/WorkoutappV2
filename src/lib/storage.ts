import AsyncStorage from "@react-native-async-storage/async-storage";
import { ActiveProgram, Exercise, WorkoutPlan, WorkoutSession } from "@/types";
import { BUILT_IN_PLANS } from "@/lib/plans";

const KEYS = {
  sessions: "@fitlog-v2/sessions",
  customExercises: "@fitlog-v2/custom_exercises",
  customPlans: "@fitlog-v2/custom_plans",
  activeProgram: "@fitlog-v2/active_program",
  deletedSessions: "@fitlog-v2/deleted_sessions",
  deletedPlans: "@fitlog-v2/deleted_plans",
} as const;

// Tombstones (id -> deletedAt) so sync can tell "deleted locally" apart from
// "never synced" instead of treating a missing local row as something to
// pull back down from remote.
type Tombstones = Record<string, number>;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

// Per-key write queue. A plain read-then-write (even one scoped to a single
// id) is a TOCTOU race if two callers can interleave: e.g. a background sync
// reads the sessions list, awaits a slow network call, and writes back a
// stale-derived result just as a workout finishes and writes its own save in
// between — whichever write lands second wins and the other is silently
// lost. Routing every mutation to a key through this queue makes read-modify
// -write pairs for that key atomic with respect to each other, no matter how
// long an awaited step in between takes.
const keyQueues = new Map<string, Promise<unknown>>();

function withKeyLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prior = keyQueues.get(key) ?? Promise.resolve();
  const result = prior.then(fn, fn);
  keyQueues.set(
    key,
    result.catch(() => {})
  );
  return result;
}

async function mutateJson<T>(key: string, fallback: T, updater: (current: T) => T): Promise<void> {
  await withKeyLock(key, async () => {
    const current = await readJson<T>(key, fallback);
    await writeJson(key, updater(current));
  });
}

export async function getDeletedSessionIds(): Promise<Tombstones> {
  return readJson<Tombstones>(KEYS.deletedSessions, {});
}

export async function clearDeletedSessionIds(ids: string[]): Promise<void> {
  await mutateJson<Tombstones>(KEYS.deletedSessions, {}, (map) => {
    const next = { ...map };
    for (const id of ids) delete next[id];
    return next;
  });
}

export async function getDeletedPlanIds(): Promise<Tombstones> {
  return readJson<Tombstones>(KEYS.deletedPlans, {});
}

export async function clearDeletedPlanIds(ids: string[]): Promise<void> {
  await mutateJson<Tombstones>(KEYS.deletedPlans, {}, (map) => {
    const next = { ...map };
    for (const id of ids) delete next[id];
    return next;
  });
}

// ---------- Sessions ----------

export async function getSessions(): Promise<WorkoutSession[]> {
  const sessions = await readJson<WorkoutSession[]>(KEYS.sessions, []);
  return sessions.sort((a, b) => b.startedAt - a.startedAt);
}

export async function saveSession(session: WorkoutSession): Promise<void> {
  await mutateJson<WorkoutSession[]>(KEYS.sessions, [], (sessions) => {
    const idx = sessions.findIndex((s) => s.id === session.id);
    if (idx >= 0) sessions[idx] = session;
    else sessions.push(session);
    return sessions;
  });
}

export async function deleteSession(id: string): Promise<void> {
  await mutateJson<WorkoutSession[]>(KEYS.sessions, [], (sessions) => sessions.filter((s) => s.id !== id));
  await mutateJson<Tombstones>(KEYS.deletedSessions, {}, (map) => ({ ...map, [id]: Date.now() }));
}

// Removes just these ids — unlike a wholesale replace, this can't clobber a
// session saved locally (e.g. a workout finished mid-sync) since it only ever
// touches the ids given, and the read-modify-write itself is serialized by
// mutateJson against every other sessions mutation.
export async function removeSessions(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const idSet = new Set(ids);
  await mutateJson<WorkoutSession[]>(KEYS.sessions, [], (sessions) => sessions.filter((s) => !idSet.has(s.id)));
}

// ---------- Custom exercises ----------

export async function getCustomExercises(): Promise<Exercise[]> {
  return readJson<Exercise[]>(KEYS.customExercises, []);
}

export async function addCustomExercise(exercise: Exercise): Promise<void> {
  await mutateJson<Exercise[]>(KEYS.customExercises, [], (list) => [...list, exercise]);
}

export async function deleteCustomExercise(id: string): Promise<void> {
  await mutateJson<Exercise[]>(KEYS.customExercises, [], (list) => list.filter((e) => e.id !== id));
}

// ---------- Plans ----------

export async function getCustomPlans(): Promise<WorkoutPlan[]> {
  return readJson<WorkoutPlan[]>(KEYS.customPlans, []);
}

export async function getAllPlans(): Promise<WorkoutPlan[]> {
  const custom = await getCustomPlans();
  return [...BUILT_IN_PLANS, ...custom];
}

export async function saveCustomPlan(plan: WorkoutPlan): Promise<void> {
  await mutateJson<WorkoutPlan[]>(KEYS.customPlans, [], (list) => {
    const idx = list.findIndex((p) => p.id === plan.id);
    if (idx >= 0) list[idx] = plan;
    else list.push(plan);
    return list;
  });
}

export async function deleteCustomPlan(id: string): Promise<void> {
  await mutateJson<WorkoutPlan[]>(KEYS.customPlans, [], (list) => list.filter((p) => p.id !== id));
  await mutateJson<Tombstones>(KEYS.deletedPlans, {}, (map) => ({ ...map, [id]: Date.now() }));
}

export async function removeCustomPlans(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const idSet = new Set(ids);
  await mutateJson<WorkoutPlan[]>(KEYS.customPlans, [], (list) => list.filter((p) => !idSet.has(p.id)));
}

// ---------- Active program ----------

export async function getActiveProgram(): Promise<ActiveProgram | null> {
  return readJson<ActiveProgram | null>(KEYS.activeProgram, null);
}

export async function setActiveProgram(program: ActiveProgram | null): Promise<void> {
  if (program) await writeJson(KEYS.activeProgram, program);
  else await AsyncStorage.removeItem(KEYS.activeProgram);
}
