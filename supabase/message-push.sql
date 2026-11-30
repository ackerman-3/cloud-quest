-- Apply after messages.sql.
begin;

create table if not exists public.dm_push_subscriptions (
  endpoint text primary key check (char_length(endpoint) <= 2048
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[a-zA-Z0-9_-]{87}$'),
  auth_key text not null check (auth_key ~ '^[a-zA-Z0-9_-]{22}$')
);
create index if not exists dm_push_subscriptions_user_idx on public.dm_push_subscriptions(user_id);
alter table public.dm_push_subscriptions enable row level security;
revoke all on public.dm_push_subscriptions from public, anon, authenticated;
grant select, delete on public.dm_push_subscriptions to authenticated;
grant insert (endpoint, p256dh, auth_key), update (p256dh, auth_key) on public.dm_push_subscriptions to authenticated;
grant select, delete on public.dm_push_subscriptions to service_role;
drop policy if exists "own push subscription" on public.dm_push_subscriptions;
create policy "own push subscription" on public.dm_push_subscriptions to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table if not exists public.dm_push_events (
  message_id uuid primary key references public.direct_messages(id) on delete cascade
);
alter table public.dm_push_events enable row level security;
revoke all on public.dm_push_events from public, anon, authenticated;
grant select, delete on public.dm_push_events to service_role;
grant select on public.direct_messages to service_role;

create or replace function public.dm_queue_push()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.dm_push_subscriptions where user_id = new.recipient_id) then
    insert into public.dm_push_events (message_id) values (new.id);
  end if;
  return new;
end;
$$;
revoke all on function public.dm_queue_push() from public, anon, authenticated;
drop trigger if exists dm_queue_push on public.direct_messages;
create trigger dm_queue_push after insert on public.direct_messages
  for each row execute function public.dm_queue_push();

create or replace function public.dm_push_peer(p_message uuid)
returns uuid language sql stable security invoker set search_path = ''
as $$
  select sender_id from public.direct_messages
  where id = p_message and recipient_id = (select auth.uid());
$$;
revoke all on function public.dm_push_peer(uuid) from public, anon, authenticated;
grant execute on function public.dm_push_peer(uuid) to authenticated;

commit;
