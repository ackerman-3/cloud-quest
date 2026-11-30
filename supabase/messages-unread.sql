-- messages.sql 실행 후 적용합니다.
begin;

create table if not exists public.dm_read_cursors (
  reader_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  peer_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null,
  last_read_id uuid not null,
  primary key (reader_id, peer_id)
);
alter table public.dm_read_cursors enable row level security;
revoke all on public.dm_read_cursors from public, anon, authenticated;
grant select on public.dm_read_cursors to authenticated;
grant insert (peer_id, last_read_at, last_read_id), update (last_read_at, last_read_id) on public.dm_read_cursors to authenticated;
drop policy if exists "own read cursor" on public.dm_read_cursors;
create policy "own read cursor" on public.dm_read_cursors to authenticated
  using (reader_id = (select auth.uid())) with check (reader_id = (select auth.uid()));

create or replace function public.dm_unread()
returns table (peer_id uuid, unread_count bigint)
language sql stable security invoker set search_path = ''
as $$
  select m.sender_id, count(*)
  from public.direct_messages m
  left join public.dm_read_cursors c
    on c.reader_id = m.recipient_id and c.peer_id = m.sender_id
  where m.recipient_id = (select auth.uid())
    and (c.last_read_at is null or (m.created_at, m.id) > (c.last_read_at, c.last_read_id))
  group by m.sender_id;
$$;

create or replace function public.dm_mark_read(p_message uuid)
returns void language sql security invoker set search_path = ''
as $$
  insert into public.dm_read_cursors as cursor_row (peer_id, last_read_at, last_read_id)
  select m.sender_id, m.created_at, m.id
  from public.direct_messages m
  where m.id = p_message and m.recipient_id = (select auth.uid())
  on conflict (reader_id, peer_id) do update
    set last_read_at = excluded.last_read_at, last_read_id = excluded.last_read_id
    where (cursor_row.last_read_at, cursor_row.last_read_id) < (excluded.last_read_at, excluded.last_read_id);
$$;

revoke all on function public.dm_unread(), public.dm_mark_read(uuid) from public, anon, authenticated;
grant execute on function public.dm_unread(), public.dm_mark_read(uuid) to authenticated;

commit;
