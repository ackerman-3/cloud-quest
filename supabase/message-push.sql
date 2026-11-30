-- 1:1 메시지 푸시 알림. messages.sql 다음에 SQL Editor에서 한 번 실행합니다.
-- 예전 방식(Database Webhook + dm_push_events)을 설정했던 프로젝트도 이 파일 하나만 실행하면 정리됩니다.
begin;

-- ── 예전 방식 정리 ──
drop trigger if exists dm_queue_push on public.direct_messages;
drop function if exists public.dm_queue_push();
drop function if exists public.dm_push_peer(uuid);
drop table if exists public.dm_push_events; -- 여기에 달린 Database Webhook 트리거도 함께 지워진다

-- ── 기기 구독 ──
create table if not exists public.dm_push_subscriptions (
  endpoint text primary key check (char_length(endpoint) <= 2048
    and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[a-zA-Z0-9_-]{87}$'),
  auth_key text not null check (auth_key ~ '^[a-zA-Z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
alter table public.dm_push_subscriptions add column if not exists created_at timestamptz not null default now();
create index if not exists dm_push_subscriptions_user_idx on public.dm_push_subscriptions(user_id);
alter table public.dm_push_subscriptions enable row level security;
revoke all on public.dm_push_subscriptions from public, anon, authenticated;
grant select, delete on public.dm_push_subscriptions to authenticated;
grant insert (endpoint, p256dh, auth_key) on public.dm_push_subscriptions to authenticated;
grant select, delete on public.dm_push_subscriptions to service_role;
drop policy if exists "own push subscription" on public.dm_push_subscriptions;
create policy "own push subscription" on public.dm_push_subscriptions to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ── 메시지마다 한 번만 보내기 위한 기록(함수만 사용) ──
create table if not exists public.dm_push_sent (
  message_id uuid primary key references public.direct_messages(id) on delete cascade,
  sent_at timestamptz not null default now()
);
alter table public.dm_push_sent enable row level security;
revoke all on public.dm_push_sent from public, anon, authenticated;
grant select, insert on public.dm_push_sent to service_role;
grant select on public.direct_messages, public.profiles to service_role;

commit;
