-- Plugins (study tools) enabled per user; additive + idempotent, no deletes.
alter table public.app_settings add column if not exists plugins jsonb not null default '[]'::jsonb;
