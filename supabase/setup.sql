-- Tanjir account server: run once in Supabase → SQL Editor → New query → Run.
-- Each person's plans, pantry and settings are one row; row-level security lets only that person read or change it.
create table if not exists public.tanjir_state (
  user_id    uuid primary key references auth.users on delete cascade,
  json       text   not null,
  saved_at   bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.tanjir_state enable row level security;
drop policy if exists "owner reads"   on public.tanjir_state;
drop policy if exists "owner writes"  on public.tanjir_state;
drop policy if exists "owner updates" on public.tanjir_state;
create policy "owner reads"   on public.tanjir_state for select using (auth.uid() = user_id);
create policy "owner writes"  on public.tanjir_state for insert with check (auth.uid() = user_id);
create policy "owner updates" on public.tanjir_state for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
