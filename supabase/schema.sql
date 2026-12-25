-- Twigora beta schema. Run once in Supabase Dashboard -> SQL Editor.
-- Every row carries user_id; RLS makes each user see only their own data.
-- The Vercel API also filters by the verified JWT user_id (defense in depth).

create table if not exists public.projects (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null, description text not null default '',
  image_url text,
  created_at timestamptz not null default now()
);
create table if not exists public.files (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id bigint not null references public.projects(id) on delete cascade,
  name text not null, file_type text not null default 'text',
  content text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.chats (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id bigint references public.projects(id) on delete set null,
  title text not null, kind text not null default 'main' check (kind in ('main','sub')),
  parent_message_id bigint, parent_chat_id bigint, roadmap_node_id bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id bigint not null references public.chats(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.roadmaps (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id bigint references public.projects(id) on delete set null,
  chat_id bigint references public.chats(id) on delete set null,
  title text not null, goal text not null, image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.roadmap_nodes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  roadmap_id bigint not null references public.roadmaps(id) on delete cascade,
  parent_node_id bigint, code text not null, title text not null,
  summary text not null default '', sort int not null default 0,
  done int not null default 0, branch_chat_id bigint,
  created_at timestamptz not null default now()
);
create table if not exists public.checklist_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null, done int not null default 0,
  period text not null default 'week' constraint checklist_items_period_check check (period in ('day', 'week')),
  period_date date not null default (date_trunc('week', now() at time zone 'Asia/Kolkata')::date),
  created_at timestamptz not null default now(),
  constraint checklist_items_week_start_check check (period <> 'week' or extract(isodow from period_date) = 1)
);
create table if not exists public.app_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reply_language text not null default 'auto',
  ui_language text not null default 'english',
  theme text not null default 'dark',
  updated_at timestamptz not null default now()
);
-- Optional per-user BYOK key. Beta default is the server GROQ_API_KEY env var;
-- this table exists only if a user saves their own key in Settings.
create table if not exists public.ai_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null default 'groq', api_key text not null default '',
  model text not null default 'openai/gpt-oss-120b',
  usage_date text not null default '', usage_count int not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_chats_user on public.chats(user_id, updated_at desc);
create index if not exists idx_messages_chat on public.messages(chat_id, id);
create index if not exists idx_nodes_roadmap on public.roadmap_nodes(roadmap_id, sort);
create index if not exists idx_files_project on public.files(project_id);
create index if not exists idx_checklist_user_period on public.checklist_items(user_id, period, period_date);

do $$
declare t text;
begin
  foreach t in array array['projects','files','chats','messages','roadmaps',
    'roadmap_nodes','checklist_items','app_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated '
      || 'using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;


-- Personal AI credentials are accessed only by the authenticated server API.
alter table public.ai_settings enable row level security;
drop policy if exists "own rows" on public.ai_settings;
revoke all privileges on table public.ai_settings from public, anon, authenticated;
grant select, insert, update, delete on table public.ai_settings to service_role;
alter table public.files add column if not exists note_version integer not null default 0;
alter table public.chats add column if not exists note_id bigint references public.files(id) on delete set null;
alter table public.chats add column if not exists note_only boolean not null default false;
create unique index if not exists idx_twigora_main_note_chat
  on public.chats (user_id, note_id) where note_only and kind = 'main' and note_id is not null;

-- A single row update appends against the latest committed content and increments the edit version.
-- Only the server role can call this, with the user ID derived from the session.
create or replace function public.append_twigora_note_reply(p_user_id uuid, p_note_id bigint, p_message_id bigint, p_content text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if p_content is null or btrim(p_content) = '' or char_length(p_content) > 60000 then return false; end if;
  update public.files n
     set content = case when n.content = '' then p_content else n.content || E'\n\n' || p_content end,
         note_version = n.note_version + 1
   where n.id = p_note_id and n.user_id = p_user_id and n.file_type = 'note'
     and exists (select 1 from public.projects p where p.id = n.project_id and p.user_id = p_user_id)
     and char_length(n.content) + char_length(p_content) + (case when n.content = '' then 0 else 2 end) <= 60000
     and exists (
       select 1
         from public.messages m join public.chats c on c.id = m.chat_id and c.user_id = p_user_id
        where m.id = p_message_id and m.user_id = p_user_id and m.role = 'assistant'
          and (c.project_id is null or c.project_id = n.project_id)
     );
  return found;
end;
$$;
revoke all privileges on function public.append_twigora_note_reply(uuid, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.append_twigora_note_reply(uuid, bigint, bigint, text) to service_role;
-- One persistent, owner-scoped analysis chat per uploaded file.
alter table public.chats add column if not exists file_id bigint;
create unique index if not exists idx_twigora_files_id_owner on public.files (id, user_id);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'twigora_chats_owned_file_fkey' and conrelid = 'public.chats'::regclass) then
    alter table public.chats add constraint twigora_chats_owned_file_fkey
      foreign key (file_id, user_id) references public.files (id, user_id) on delete cascade;
  end if;
end $$;
create unique index if not exists idx_twigora_main_file_chat
  on public.chats (user_id, file_id) where file_id is not null and kind = 'main';
create index if not exists idx_twigora_file_chat_ref
  on public.chats (file_id, user_id) where file_id is not null;

-- ChatGPT-parity: pin/archive + custom instructions (22 Dec 2026).
alter table public.chats add column if not exists pinned boolean not null default false;
alter table public.chats add column if not exists archived boolean not null default false;
alter table public.app_settings add column if not exists custom_instructions text not null default '';
create index if not exists idx_chats_user_pinned on public.chats(user_id, pinned, archived, updated_at desc);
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
