-- 브릿지(Bridge) Supabase 준비 SQL — 여러 번 실행해도 안전합니다.
-- Supabase Dashboard > SQL Editor > New query 에 붙여넣고 Run.

-- 브릿지(Bridge) 준비 SQL — 여러 번 실행해도 안전합니다
create table if not exists public.bridge_messages (
  id uuid primary key default gen_random_uuid(),
  room_hash text not null,
  kind text not null default 'text',
  payload text not null,
  file_path text,
  file_size bigint default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_bridge_messages_room_created
  on public.bridge_messages (room_hash, created_at desc);

alter table public.bridge_messages enable row level security;

drop policy if exists "bridge anon select" on public.bridge_messages;
create policy "bridge anon select" on public.bridge_messages
  for select to anon using (true);

drop policy if exists "bridge anon insert" on public.bridge_messages;
create policy "bridge anon insert" on public.bridge_messages
  for insert to anon with check (true);

drop policy if exists "bridge anon delete" on public.bridge_messages;
create policy "bridge anon delete" on public.bridge_messages
  for delete to anon using (true);

do $$ begin
  alter publication supabase_realtime add table public.bridge_messages;
exception when others then null;
end $$;

insert into storage.buckets (id, name, public, file_size_limit)
values ('bridge-files', 'bridge-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "bridge anon storage select" on storage.objects;
create policy "bridge anon storage select" on storage.objects
  for select to anon using (bucket_id = 'bridge-files');

drop policy if exists "bridge anon storage insert" on storage.objects;
create policy "bridge anon storage insert" on storage.objects
  for insert to anon with check (bucket_id = 'bridge-files');

drop policy if exists "bridge anon storage delete" on storage.objects;
create policy "bridge anon storage delete" on storage.objects
  for delete to anon using (bucket_id = 'bridge-files');
