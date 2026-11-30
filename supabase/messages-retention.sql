-- messages.sql 적용 후 실행합니다. 기존 메시지도 보낸 시점에 따라 만료됩니다.
begin;

create extension if not exists pg_cron with schema pg_catalog;

create index if not exists direct_messages_created_at_idx on public.direct_messages (created_at);

drop policy if exists "read only unexpired messages" on public.direct_messages;
create policy "read only unexpired messages" on public.direct_messages
  as restrictive for select to authenticated
  using (created_at > now() - interval '336 hours');

select cron.schedule(
  'cloud-quest-expire-direct-messages',
  '0 * * * *',
  $$delete from public.direct_messages where created_at <= now() - interval '336 hours';$$
);

commit;
