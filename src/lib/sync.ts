import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  getSessions,
  saveSession,
  removeSessions,
  getCustomPlans,
  saveCustomPlan,
  removeCustomPlans,
  getDeletedSessionIds,
  clearDeletedSessionIds,
  getDeletedPlanIds,
  clearDeletedPlanIds,
} from "@/lib/storage";

export interface SyncResult {
  ok: boolean;
  message: string;
}

// Last-write-wins sync keyed by record id + updatedAt. Pushes any local
// session/plan newer than its remote counterpart, then pulls anything remote
// that's missing or newer locally. Simple and good enough for a single user
// using a phone + a browser, which is this app's actual use case.
//
// Two invariants that are easy to get wrong here:
// - Deletions are a durable remote `deleted_at` tombstone, not a local-only
//   flag or a hard remote delete. A hard delete (or a tombstone only this
//   device remembers) only stops THIS device from resurrecting the row; a
//   second device that never ran the delete locally would just see the row
//   missing/gone and re-upload its own stale copy on its next sync. A
//   deleted_at column every device reads on every sync is what makes the
//   deletion actually stick everywhere.
// - Local storage is never blind-overwritten with a merged snapshot. Each
//   row sync decides to touch is written individually (saveSession /
//   removeSessions), re-reading fresh right before that specific write. A
//   whole-table replace built from an earlier read can silently erase a
//   workout saved locally (e.g. finishing a workout) while the network calls
//   in between were in flight.
export async function syncAll(): Promise<SyncResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: "Sync isn't set up yet. Add Supabase keys in Settings to enable it." };
  }

  const { data: userData } = await supabase.auth.getUser();
  const user = userData?.user;
  if (!user) {
    return { ok: false, message: "Sign in to sync your data." };
  }

  try {
    await syncSessions(user.id);
    await syncPlans(user.id);
    return { ok: true, message: "Synced." };
  } catch (err: any) {
    return { ok: false, message: err?.message ?? "Sync failed." };
  }
}

interface RemoteSessionRow {
  id: string;
  date: string;
  started_at: string;
  ended_at: string | null;
  entries: any;
  notes: string | null;
  updated_at: string;
  deleted_at: string | null;
}

async function syncSessions(userId: string) {
  if (!supabase) return;

  const { data: remoteRows, error } = await supabase
    .from("workout_sessions")
    .select("id,date,started_at,ended_at,entries,notes,updated_at,deleted_at")
    .eq("user_id", userId);
  if (error) throw error;
  const remoteById = new Map<string, RemoteSessionRow>((remoteRows ?? []).map((r) => [r.id, r]));

  // Push this device's pending local deletions as a durable remote tombstone
  // (deleted_at), so every device sees the same deletion on its next sync —
  // not just the device that performed it. A remote row newer than the
  // delete means someone updated it since; drop the tombstone and let that
  // update win instead of deleting out from under it.
  const deletedIds = await getDeletedSessionIds();
  const resolvedTombstones: string[] = [];
  for (const [id, deletedAt] of Object.entries(deletedIds)) {
    const remote = remoteById.get(id);
    if (!remote) {
      resolvedTombstones.push(id); // never reached the server; nothing to protect other devices from
      continue;
    }
    if (new Date(remote.updated_at).getTime() <= deletedAt) {
      const deletedAtIso = new Date(deletedAt).toISOString();
      const { error: delErr } = await supabase
        .from("workout_sessions")
        .update({ deleted_at: deletedAtIso, updated_at: deletedAtIso })
        .eq("id", id)
        .eq("user_id", userId);
      if (delErr) throw delErr;
      remote.deleted_at = deletedAtIso;
      remote.updated_at = deletedAtIso;
    }
    resolvedTombstones.push(id);
  }
  if (resolvedTombstones.length > 0) await clearDeletedSessionIds(resolvedTombstones);

  // Read local fresh, right before deciding what to push/pull — not at the
  // top of this function, so anything saved while the network calls above
  // were in flight is included rather than overwritten later.
  const local = await getSessions();
  const seen = new Set<string>();
  const toUpsert: any[] = [];
  const toRemoveLocally: string[] = [];
  const toPullIn: RemoteSessionRow[] = [];

  for (const s of local) {
    seen.add(s.id);
    const remote = remoteById.get(s.id);
    const remoteUpdatedAt = remote ? new Date(remote.updated_at).getTime() : -Infinity;

    if (remote?.deleted_at && remoteUpdatedAt >= s.updatedAt) {
      // Deleted elsewhere after our local copy's last edit — drop it here
      // too instead of re-uploading a zombie copy of it.
      toRemoveLocally.push(s.id);
      continue;
    }

    if (!remote || remoteUpdatedAt < s.updatedAt) {
      toUpsert.push({
        id: s.id,
        user_id: userId,
        date: s.date,
        started_at: new Date(s.startedAt).toISOString(),
        ended_at: s.endedAt ? new Date(s.endedAt).toISOString() : null,
        entries: s.entries,
        notes: s.notes ?? null,
        updated_at: new Date(s.updatedAt).toISOString(),
        deleted_at: null, // local edit is newer than any remote delete — this is an undelete
      });
    } else if (remoteUpdatedAt > s.updatedAt) {
      // A genuine update from elsewhere (not a delete) is newer than our copy.
      toPullIn.push(remote as RemoteSessionRow);
    }
  }

  for (const r of remoteById.values()) {
    if (seen.has(r.id) || r.deleted_at) continue;
    toPullIn.push(r); // new to this device
  }

  if (toUpsert.length > 0) {
    const { error: upsertErr } = await supabase.from("workout_sessions").upsert(toUpsert);
    if (upsertErr) throw upsertErr;
  }
  if (toRemoveLocally.length > 0) await removeSessions(toRemoveLocally);
  for (const r of toPullIn) {
    await saveSession({
      id: r.id,
      date: r.date,
      startedAt: new Date(r.started_at).getTime(),
      endedAt: r.ended_at ? new Date(r.ended_at).getTime() : undefined,
      entries: r.entries ?? [],
      notes: r.notes ?? undefined,
      updatedAt: new Date(r.updated_at).getTime(),
      synced: true,
    });
  }
}

interface RemotePlanRow {
  id: string;
  name: string;
  description: string | null;
  days: any;
  updated_at: string;
  deleted_at: string | null;
}

async function syncPlans(userId: string) {
  if (!supabase) return;

  const { data: remoteRows, error } = await supabase
    .from("workout_plans")
    .select("id,name,description,days,updated_at,deleted_at")
    .eq("user_id", userId);
  if (error) throw error;
  const remoteById = new Map<string, RemotePlanRow>((remoteRows ?? []).map((r) => [r.id, r]));

  const deletedIds = await getDeletedPlanIds();
  const resolvedTombstones: string[] = [];
  for (const [id, deletedAt] of Object.entries(deletedIds)) {
    const remote = remoteById.get(id);
    if (!remote) {
      resolvedTombstones.push(id);
      continue;
    }
    if (new Date(remote.updated_at).getTime() <= deletedAt) {
      const deletedAtIso = new Date(deletedAt).toISOString();
      const { error: delErr } = await supabase
        .from("workout_plans")
        .update({ deleted_at: deletedAtIso, updated_at: deletedAtIso })
        .eq("id", id)
        .eq("user_id", userId);
      if (delErr) throw delErr;
      remote.deleted_at = deletedAtIso;
      remote.updated_at = deletedAtIso;
    }
    resolvedTombstones.push(id);
  }
  if (resolvedTombstones.length > 0) await clearDeletedPlanIds(resolvedTombstones);

  const local = await getCustomPlans();
  const seen = new Set<string>();
  const toRemoveLocally: string[] = [];
  const toPullIn: RemotePlanRow[] = [];

  for (const p of local) {
    seen.add(p.id);
    const remote = remoteById.get(p.id);
    const remoteUpdatedAt = remote ? new Date(remote.updated_at).getTime() : -Infinity;

    if (remote?.deleted_at && remoteUpdatedAt >= p.updatedAt) {
      toRemoveLocally.push(p.id);
      continue;
    }

    if (!remote || remoteUpdatedAt < p.updatedAt) {
      const { error: upsertErr } = await supabase.from("workout_plans").upsert({
        id: p.id,
        user_id: userId,
        name: p.name,
        description: p.description ?? null,
        days: p.days,
        updated_at: new Date(p.updatedAt).toISOString(),
        deleted_at: null,
      });
      if (upsertErr) throw upsertErr;
    } else if (remoteUpdatedAt > p.updatedAt) {
      toPullIn.push(remote as RemotePlanRow);
    }
  }

  if (toRemoveLocally.length > 0) await removeCustomPlans(toRemoveLocally);

  for (const r of remoteById.values()) {
    if (seen.has(r.id) || r.deleted_at) continue;
    toPullIn.push(r); // new to this device
  }

  for (const r of toPullIn) {
    await saveCustomPlan({
      id: r.id,
      name: r.name,
      description: r.description ?? undefined,
      days: r.days ?? [],
      updatedAt: new Date(r.updated_at).getTime(),
      synced: true,
    });
  }
}
