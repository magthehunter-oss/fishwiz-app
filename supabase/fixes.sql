-- Run this entire file in Supabase Dashboard → SQL Editor → New Query → Run.
-- Fixes for App Store review round (build 17):
--   1. Ensures fishing_sessions table + RLS policies exist (fixes "Could not save session" error)
--   2. Adds a delete_account() RPC for in-app account deletion (Guideline 5.1.1(v))

-- ============================================================
-- 1. fishing_sessions table + RLS
-- ============================================================
create table if not exists public.fishing_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  catch_result text not null,
  water_types text[] default '{}',
  time_of_day text,
  flies_used jsonb default '[]',
  notes text,
  fished_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.fishing_sessions enable row level security;

drop policy if exists "Users can insert their own sessions" on public.fishing_sessions;
create policy "Users can insert their own sessions"
  on public.fishing_sessions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can view their own sessions" on public.fishing_sessions;
create policy "Users can view their own sessions"
  on public.fishing_sessions for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================
-- 2. Account deletion RPC
-- ============================================================
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  delete from public.fishing_sessions where user_id = uid;
  delete from public.profiles where id = uid;
  delete from public.user_profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.delete_account() to authenticated;
