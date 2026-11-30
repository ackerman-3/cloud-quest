-- 이전에 메시지 푸시를 설정한 프로젝트에서만 실행합니다.
begin;

drop trigger if exists dm_queue_push on public.direct_messages;
drop function if exists public.dm_queue_push();
drop function if exists public.dm_push_peer(uuid);
-- 이벤트 테이블에 달린 Database Webhook 트리거도 함께 제거됩니다.
drop table if exists public.dm_push_events;
drop table if exists public.dm_push_subscriptions;

commit;
