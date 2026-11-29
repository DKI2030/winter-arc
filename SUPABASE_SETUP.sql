-- Run this once in Supabase Dashboard > SQL Editor.
-- This stores the existing 90-day app state as JSONB, preserving the current app structure.
create table if not exists public.user_protocols (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.user_protocols enable row level security;

drop policy if exists "Users can read own protocol" on public.user_protocols;
create policy "Users can read own protocol"
on public.user_protocols for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own protocol" on public.user_protocols;
create policy "Users can insert own protocol"
on public.user_protocols for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own protocol" on public.user_protocols;
create policy "Users can update own protocol"
on public.user_protocols for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
