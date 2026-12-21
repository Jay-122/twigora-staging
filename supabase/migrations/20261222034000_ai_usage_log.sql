-- AI usage log: rate-limit + cost-cap enforcement and per-call cost/latency
-- visibility (22 Dec 2026). Additive + idempotent, no deletes. Server-only:
-- clients get no access; only the service role (api/actions.ts) reads/writes.
create table if not exists public.ai_usage_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id text,
  action text,
  provider text not null default '',
  model text not null default '',
  status text not null default 'ok',
  latency_ms int not null default 0,
  prompt_tokens_est int not null default 0,
  completion_tokens_est int not null default 0,
  est_cost_usd numeric(12,6) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_usage_user_time on public.ai_usage_log(user_id, created_at desc);
create index if not exists idx_ai_usage_time on public.ai_usage_log(created_at desc);
alter table public.ai_usage_log enable row level security;
drop policy if exists "own rows" on public.ai_usage_log;
revoke all privileges on table public.ai_usage_log from public, anon, authenticated;
grant select, insert, update, delete on table public.ai_usage_log to service_role;
