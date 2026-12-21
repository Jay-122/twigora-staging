-- Apply in Supabase SQL Editor before/with the 22 Dec deploy.
-- Frontend keeps a local fallback until this runs, so deploy will not break.
alter table public.chats add column if not exists pinned boolean not null default false;
alter table public.chats add column if not exists archived boolean not null default false;
alter table public.app_settings add column if not exists custom_instructions text not null default '';
create index if not exists idx_chats_user_pinned on public.chats(user_id, pinned, archived, updated_at desc);
