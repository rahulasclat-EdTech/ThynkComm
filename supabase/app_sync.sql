-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Cloud copy of the app's browser settings (templates, WhatsApp account, theme, users, ...).
-- RLS is ON with no policies: only the server (service role key, via /api/sync) can read or write it.
create table if not exists public.app_sync (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_sync enable row level security;
