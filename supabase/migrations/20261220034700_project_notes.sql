begin;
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
commit;
