begin;

create table if not exists public.direct_messages (
  id uuid primary key,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default clock_timestamp(),
  check (sender_id <> recipient_id)
);

create index if not exists direct_messages_sender_idx on public.direct_messages (sender_id, recipient_id, created_at desc, id desc);
create index if not exists direct_messages_recipient_idx on public.direct_messages (recipient_id, sender_id, created_at desc, id desc);
alter table public.direct_messages enable row level security;

revoke all on public.direct_messages from public, anon, authenticated;
grant select on public.direct_messages to authenticated;
grant insert (id, recipient_id, body) on public.direct_messages to authenticated;

drop policy if exists "participants read messages" on public.direct_messages;
create policy "participants read messages" on public.direct_messages for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));

drop policy if exists "send own messages" on public.direct_messages;
create policy "send own messages" on public.direct_messages for insert to authenticated
  with check ((select auth.uid()) = sender_id);

create or replace function public.dm_inbox()
returns table (peer_id uuid, body text, created_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  with messages as (
    select m.id,
      case when m.sender_id = auth.uid() then m.recipient_id else m.sender_id end as peer_id,
      m.body, m.created_at
    from public.direct_messages m
  ), latest as (
    select distinct on (m.peer_id) m.peer_id, m.body, m.created_at, m.id
    from messages m
    order by m.peer_id, m.created_at desc, m.id desc
  )
  select l.peer_id, l.body, l.created_at
  from latest l
  order by l.created_at desc, l.id desc;
$$;

create or replace function public.dm_thread(p_peer uuid, p_before_at timestamptz default null, p_before_id uuid default null)
returns setof public.direct_messages
language sql stable security invoker set search_path = ''
as $$
  select m.* from public.direct_messages m
  where ((m.sender_id = auth.uid() and m.recipient_id = p_peer)
    or (m.recipient_id = auth.uid() and m.sender_id = p_peer))
    and (p_before_at is null or (m.created_at, m.id) < (p_before_at, p_before_id))
  order by m.created_at desc, m.id desc
  limit 30;
$$;

create or replace function public.dm_send(p_id uuid, p_peer uuid, p_body text)
returns void
language sql security invoker set search_path = ''
as $$
  insert into public.direct_messages (id, recipient_id, body)
  values (p_id, p_peer, btrim(p_body))
  on conflict (id) do nothing;
$$;

revoke all on function public.dm_inbox(), public.dm_thread(uuid, timestamptz, uuid), public.dm_send(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.dm_inbox(), public.dm_thread(uuid, timestamptz, uuid), public.dm_send(uuid, uuid, text) to authenticated;

commit;
