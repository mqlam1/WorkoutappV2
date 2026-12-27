-- FitLog cloud sync schema.
-- Run this once in your Supabase project's SQL Editor (Dashboard > SQL Editor > New query).

create table if not exists public.workout_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  entries jsonb not null default '[]'::jsonb,
  notes text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.workout_plans (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  days jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Safe to re-run against a database created before deleted_at existed.
alter table public.workout_sessions add column if not exists deleted_at timestamptz;
alter table public.workout_plans add column if not exists deleted_at timestamptz;

create index if not exists workout_sessions_user_id_idx on public.workout_sessions (user_id);
create index if not exists workout_plans_user_id_idx on public.workout_plans (user_id);

alter table public.workout_sessions enable row level security;
alter table public.workout_plans enable row level security;

create policy "Users manage their own sessions"
  on public.workout_sessions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage their own plans"
  on public.workout_plans
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
