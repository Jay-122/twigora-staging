-- Run for an existing Twigora database before deploying the corresponding server patch.
begin;
alter table public.ai_settings enable row level security;
drop policy if exists "own rows" on public.ai_settings;
revoke all privileges on table public.ai_settings from public, anon, authenticated;
grant select, insert, update, delete on table public.ai_settings to service_role;
commit;
