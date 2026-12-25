-- Twigora beta waitlist (24 Dec 2026). Public capture happens ONLY through
-- the server API (api/actions.ts joinWaitlist, service role). Clients get no
-- access at all: no public read of the list, no direct insert from browser.
-- Additive + idempotent, no deletes. Run BEFORE deploying the waitlist code,
-- or the form will return a friendly "not open yet" error until this runs.
create table if not exists public.waitlist (
  id bigint generated always as identity primary key,
  email text not null unique check (char_length(email) between 5 and 254),
  source text not null default 'direct' check (source in ('landing', 'quota', 'direct')),
  utm_source text check (utm_source is null or char_length(utm_source) <= 100),
  utm_medium text check (utm_medium is null or char_length(utm_medium) <= 100),
  utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 100),
  ip_hash text,
  created_at timestamptz not null default now()
);
-- If the table was created by an earlier version of this migration, add
-- the UTM columns now (no-op on a fresh create above).
alter table public.waitlist add column if not exists utm_source text check (utm_source is null or char_length(utm_source) <= 100);
alter table public.waitlist add column if not exists utm_medium text check (utm_medium is null or char_length(utm_medium) <= 100);
alter table public.waitlist add column if not exists utm_campaign text check (utm_campaign is null or char_length(utm_campaign) <= 100);
create index if not exists idx_waitlist_created on public.waitlist(created_at desc);
create index if not exists idx_waitlist_ip_time on public.waitlist(ip_hash, created_at desc);
alter table public.waitlist enable row level security;
drop policy if exists "own rows" on public.waitlist;
revoke all privileges on table public.waitlist from public, anon, authenticated;
grant select, insert, update, delete on table public.waitlist to service_role;
