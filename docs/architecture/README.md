# Lockdown Fit — Architecture

This document describes how Lockdown Fit is put together as of the current
codebase: an offline-first Expo/React Native client with an optional
Supabase backend for cross-device sync. It reflects what's actually
implemented, not a future plan — where something is a known gap, it's
called out as such.

## 1. System overview

```
┌─────────────────────────────────────────────┐
│                Expo app (client)             │
│  iOS (native) · Web (browser, same bundle)   │
│                                               │
│  expo-router screens (src/app)               │
│       │                                      │
│  hooks (useSessions, usePlans, useAuth)      │
│       │                                      │
│  src/lib/storage.ts  ──────────────────────┐ │
│  (AsyncStorage, source of truth for the UI) │ │
│       │                                     │ │
│  src/lib/sync.ts  (manual, user-triggered)  │ │
│       │                                     │ │
└───────┼─────────────────────────────────────┼─┘
        │ supabase-js (HTTPS)                  │
        ▼                                      │
┌─────────────────────────────────────────────┐│
│              Supabase project                 │
│  Auth (email + password)                      │
│  Postgres: workout_sessions, workout_plans    │
│  Row-Level Security (auth.uid() = user_id)    │
└───────────────────────────────────────────────┘
```

- **Client**: a single Expo codebase (`tracker/`) targeting iOS and web from
  the same source. There's no separate backend process the client talks to
  for anything except Supabase — all business logic (plans, stats, timers)
  runs on-device.
- **Backend**: Supabase, used only for two things — email/password auth and
  storing two Postgres tables. It's **optional**: `isSupabaseConfigured`
  (`src/lib/supabase.ts:8`) is `false` whenever `.env` has no Supabase URL/key,
  and the whole app — logging, plans, timers, charts — works with it `false`.
  Nothing else in the app calls Supabase directly except `useAuth.ts` and
  `sync.ts`.
- **Storage**: `AsyncStorage` (`src/lib/storage.ts`) is the only thing
  screens read from. Supabase is never read directly by a screen; sync just
  reconciles AsyncStorage with Postgres and screens re-read AsyncStorage
  afterward via each hook's `refresh()`.

## 2. Data model

| Local type (`src/types.ts`) | AsyncStorage key | Supabase table | Synced? |
|---|---|---|---|
| `WorkoutSession[]` | `@fitlog/sessions` | `workout_sessions` | Yes |
| `WorkoutPlan[]` (custom only) | `@fitlog/custom_plans` | `workout_plans` | Yes |
| `Exercise[]` (custom only) | `@fitlog/custom_exercises` | — | **No** |
| `ActiveProgram` | `@fitlog/active_program` | — | **No** |

Built-in exercises (`src/lib/exercises.ts`) and built-in plans
(`src/lib/plans.ts`) are static data bundled with the app, not stored at
all — they don't need syncing because they ship with every install.

**Row shape.** Each session/plan keeps the same `id` (client-generated
UUID v4-ish, `src/lib/id.ts`) in both AsyncStorage and Postgres, so a record
has one identity everywhere. `entries` (sets) and `days` (plan structure)
are stored as opaque `jsonb` columns in Postgres — Supabase doesn't need to
know their shape, which keeps schema changes client-side only.

**Row-level security.** Every row carries `user_id`, and both tables have
one RLS policy each:

```sql
using (auth.uid() = user_id) with check (auth.uid() = user_id)
```

A signed-in user can only ever see or write their own rows; there is no
sharing, no admin role, no cross-user query path. This is enforced in
Postgres, not in client code, so it holds even if the client had a bug.

**Known gap — deletes don't sync.** `deleteSession`/`deleteCustomPlan`
(`src/lib/storage.ts`) only remove the local row. There's no tombstone, so
a session deleted on one device reappears on the next sync from any device
that still has it. Soft-deletes (a `deleted_at` column) would be the fix if
this becomes a problem.

## 3. Auth flow

Lockdown Fit only supports **email + password** today (`useAuth.ts`,
`settings.tsx`). There is no OAuth/social sign-in implemented — if that's
ever wanted, it's new work, not a configuration flag.

### Sign up / sign in

```
User (Settings tab)
  │  enter email + password, tap "Create account" or "Sign in"
  ▼
useAuth().signUp() / signIn()
  │  supabase.auth.signUp({email,password})
  │  supabase.auth.signInWithPassword({email,password})
  ▼
Supabase Auth
  │  creates/validates auth.users row, returns access + refresh token
  ▼
supabase-js client (storage: AsyncStorage, persistSession: true)
  │  session persisted on-device; onAuthStateChange fires
  ▼
useAuth() updates `user` state → Settings screen re-renders signed-in
```

- Supabase's email-confirmation setting determines whether `signUp` yields
  an immediately-usable session or requires clicking a confirmation email
  first; that's configured in the Supabase dashboard, not in this app.
- There's no password-reset UI in the app yet — that's a Supabase Auth
  dashboard/API capability that isn't wired up client-side.

### Session persistence & refresh

`src/lib/supabase.ts` configures the client with
`storage: AsyncStorage, autoRefreshToken: true, persistSession: true`. In
practice:

- The session (access + refresh token) survives app restarts, stored in
  AsyncStorage on that device.
- `supabase-js` refreshes the access token automatically in the background
  before it expires — screens never see an expired-token error from normal
  use.
- `detectSessionInUrl: false` because there's no web-based OAuth redirect
  to catch — irrelevant until/unless OAuth is added.

### Sign out

`signOut()` calls `supabase.auth.signOut()`, which clears the local
session from AsyncStorage and fires `onAuthStateChange`. **It does not
touch `@fitlog/sessions` or `@fitlog/custom_plans`** — workout history
stays on the device after sign-out; only the ability to sync it goes away
until the user signs back in.

## 4. Sync strategy

Sync is **manual and whole**, not automatic or incremental: the user taps
"Sync now" (Settings tab) → `syncAll()` (`src/lib/sync.ts`). There is no
background sync, no sync-on-app-open, no realtime subscription.

**Algorithm — last-write-wins by `updatedAt`**, run independently for
sessions and plans:

1. Read all local rows and all remote rows for the signed-in user
   (`select ... .eq("user_id", userId)` — RLS would enforce this scoping
   even without the explicit filter).
2. **Push**: for each local row, if there's no remote row with that `id`,
   or the remote row's `updated_at` is older than the local `updatedAt`,
   upsert it to Supabase.
3. **Pull**: for each remote row, if there's no local row with that `id`,
   or the remote `updated_at` is newer than local, overwrite the local
   copy and mark it `synced: true`.
4. Write the merged set back to AsyncStorage in one shot
   (`replaceAllSessions`).

This is deliberately simple — good enough for "one person, a phone and a
browser," which is the stated use case (`sync.ts:13`), not a general CRDT
or operational-transform sync engine. Two consequences worth knowing:

- **Conflict resolution is just "newest timestamp wins," whole-record.**
  If the same session is edited offline on two devices before either
  syncs, the later `updatedAt` wins entirely — there's no field-level
  merge.
- **First sync on a fresh account is the migration path.** There's no
  separate "migrate my local history" step: the first time an existing
  user with local-only history signs in and taps "Sync now", step 2 above
  pushes every local session/plan up, because the remote table is empty
  for that `user_id`. See §5.

## 5. Local → cloud migration (existing users)

There's no explicit migration code, and none is needed given how sync is
built — but it's worth spelling out the sequence an existing user (who's
been using the app offline-only) goes through, since it's an emergent
property of §4 rather than a designed flow:

1. **Before cloud sync exists for them**: all data lives only in
   AsyncStorage on one device. Nothing changes until they opt in.
2. **They set up Supabase** (`supabase/README.md`): create a project, run
   `schema.sql`, add the URL/anon key to `.env`, restart the dev server (or
   rebuild, for a production install). `isSupabaseConfigured` flips to
   `true`.
3. **They create an account** in the Settings tab. No local data moves yet
   — signing up only creates an `auth.users` row.
4. **They tap "Sync now."** Since `workout_sessions`/`workout_plans` are
   empty for their new `user_id`, every local row is pushed as-is (§4 step
   2). Nothing is pulled back (there's nothing remote yet), so local data
   is preserved unchanged and now also exists in Postgres.
5. **On a second device**, they sign in with the same account and tap
   "Sync now": step 3 of §4 pulls everything down, populating that
   device's AsyncStorage from the first device's history.

Risks with this implicit approach, if the app grows beyond one careful
user:

- If `schema.sql` is ever changed (new required column, renamed field),
  existing local rows pushed by old app versions could fail the upsert or
  silently miss the new field — there's no schema-version negotiation.
  Migrations should be additive/nullable to stay compatible with clients
  that haven't updated.
- Custom exercises and the active program (table in §2) never reach the
  cloud, so "migrating" to a new device today still means manually
  recreating custom exercises there — only sessions and plans travel.
- There's no "undo"/backup step before the first push — if local data is
  somehow wrong (e.g. corrupted AsyncStorage JSON caught by the
  `readJson` fallback-to-`[]` in `storage.ts`), that empty/partial state
  would be what gets pushed. Worth a manual export/backup step if this
  risk matters before cloud sync is promoted beyond "optional."

## 6. Where to look in the code

| Concern | File |
|---|---|
| Local persistence | `src/lib/storage.ts` |
| Supabase client setup | `src/lib/supabase.ts` |
| Auth state + actions | `src/hooks/useAuth.ts` |
| Sync algorithm | `src/lib/sync.ts` |
| Schema + RLS | `supabase/schema.sql` |
| Sync/auth UI | `src/app/(tabs)/settings.tsx` |
| Domain types | `src/types.ts` |
