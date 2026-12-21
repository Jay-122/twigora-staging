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
