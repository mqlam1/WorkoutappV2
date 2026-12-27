# Setting up cloud sync (optional)

Lockdown Fit works fully offline out of the box — workouts are saved on-device. To
sync between your iPhone and your PC's browser, connect a free Supabase
project. This takes about 5 minutes and is entirely self-serve (you'll create
your own account, nothing is created on your behalf).

1. Go to https://supabase.com, sign up for a free account, and create a new project.
2. In your project, open **SQL Editor** → **New query**, paste the contents of
   `supabase/schema.sql` (in this folder), and run it. This creates the
   `workout_sessions` and `workout_plans` tables with row-level security so
   each user can only see their own data.
3. In **Project Settings → API**, copy the **Project URL** and the
   **anon public** key.
4. In the `tracker/` folder, copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
5. Paste your values into `.env`:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
6. Restart the dev server (`npx expo start -c`). The Settings tab in the app
   will now show a sign-in form — create an account there (in the app, with
   your own email), then tap **Sync now** on each device.

`.env` is gitignored, so your keys never get committed. The anon key is safe
to ship in a client app — it only allows what the row-level security policies
in `schema.sql` permit (each signed-in user can only read/write their own
rows).
