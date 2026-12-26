-- 초안입니다. 아직 실제 서버에서 실행하지 않았습니다. 순서와 확인 창은 SERVER-SETUP.md "예전 로그인 기능 닫기".
-- 예전 로그인 때 쓰던 기능(랭킹, 기록 동기화, 프로필, 1:1 메시지, 메시지 알림, 참여자 수)을 일반 계정과 방문자에게 닫습니다. 지금 앱과 운영자 페이지는 쓰지 않습니다.
--  · 함수 8개를 부를 수 없고, 표 5개를 읽거나 쓸 수 없게 됩니다. 운영자 계정도 앱 쪽에서는 못 부르며, Supabase 화면에서는 그대로 볼 수 있습니다.
--  · 실시간 전달 목록에서 1:1 메시지 표를 뺍니다. 실시간의 "삭제됨" 알림은 읽기 조건(RLS)을 거치지 않기 때문입니다.
--  · 그대로 두는 것: 운영자 로그인(board_meta, board_is_admin), 문의와 차단(anon_board_…), 공지(notice_…), 읽기 조건(정책), 오래된 메시지를 지우는 예약 작업, 서버 내부용 권한(service_role).
-- 표, 자료, 함수, 계정은 지우지 않습니다. 여러 번 실행해도 됩니다. 되돌리기: old-login-close-undo.sql
-- 지금 권한이 저장소의 기록과 조금이라도 다르면 아무것도 바꾸지 않고 멈춥니다. 되돌렸을 때 지금과 똑같게 하기 위해서입니다.
-- 주의: 이 뒤에 schema.sql, ranking…sql, 예전 메시지 SQL을 다시 실행하면 다시 열립니다. 그때는 이 파일도 다시 실행하세요.
begin;

do $$
declare
  v_want constant text[] := array[
    'table profiles authenticated SELECT',
    'column profiles.nickname authenticated UPDATE',
    'column profiles.avatar authenticated UPDATE',
    'column profiles.title authenticated UPDATE',
    'column profiles.status_msg authenticated UPDATE',
    'table progress authenticated SELECT',
    'table direct_messages authenticated SELECT',
    'column direct_messages.id authenticated INSERT',
    'column direct_messages.recipient_id authenticated INSERT',
    'column direct_messages.body authenticated INSERT',
    'table dm_read_cursors authenticated SELECT',
    'column dm_read_cursors.peer_id authenticated INSERT',
    'column dm_read_cursors.last_read_at authenticated INSERT',
    'column dm_read_cursors.last_read_id authenticated INSERT',
    'column dm_read_cursors.last_read_at authenticated UPDATE',
    'column dm_read_cursors.last_read_id authenticated UPDATE',
    'table dm_push_subscriptions authenticated SELECT',
    'table dm_push_subscriptions authenticated DELETE',
    'column dm_push_subscriptions.endpoint authenticated INSERT',
    'column dm_push_subscriptions.p256dh authenticated INSERT',
    'column dm_push_subscriptions.auth_key authenticated INSERT',
    'function get_ranking() authenticated EXECUTE',
    'function save_progress(jsonb, bigint, boolean, jsonb) authenticated EXECUTE',
    'function member_count() anon EXECUTE',
    'function member_count() authenticated EXECUTE',
    'function dm_inbox() authenticated EXECUTE',
    'function dm_mark_read(uuid) authenticated EXECUTE',
    'function dm_send(uuid, uuid, text) authenticated EXECUTE',
    'function dm_thread(uuid, timestamp with time zone, uuid) authenticated EXECUTE',
    'function dm_unread() authenticated EXECUTE'
  ];
  v_now text[];
begin
  select coalesce(array_agg(v), '{}') into v_now from (
    select x.kind || ' ' || x.name || ' ' || case when x.grantee = 0 then 'PUBLIC' else x.grantee::regrole::text end || ' ' || x.privilege_type || case when x.is_grantable then '*' else '' end as v
    from (
      select 'table' as kind, c.relname::text as name, a.grantee, a.privilege_type, a.is_grantable from pg_class c, aclexplode(c.relacl) a
        where c.relnamespace = 'public'::regnamespace and c.relname in ('profiles', 'progress', 'direct_messages', 'dm_read_cursors', 'dm_push_subscriptions')
      union all
      select 'column', c.relname || '.' || t.attname, a.grantee, a.privilege_type, a.is_grantable from pg_class c join pg_attribute t on t.attrelid = c.oid and not t.attisdropped, aclexplode(t.attacl) a
        where c.relnamespace = 'public'::regnamespace and c.relname in ('profiles', 'progress', 'direct_messages', 'dm_read_cursors', 'dm_push_subscriptions')
      union all
      select 'function', p.proname || '(' || oidvectortypes(p.proargtypes) || ')', a.grantee, a.privilege_type, a.is_grantable from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where p.pronamespace = 'public'::regnamespace and p.proname in ('get_ranking', 'save_progress', 'member_count', 'dm_inbox', 'dm_mark_read', 'dm_send', 'dm_thread', 'dm_unread')
    ) x where x.grantee in (0, 'anon'::regrole, 'authenticated'::regrole)
  ) n;
  -- 이미 닫힌 상태(다시 실행)이거나, 기록과 똑같이 열린 상태여야 한다
  if v_now <> '{}' and not (v_now @> v_want and v_want @> v_now) then
    raise exception '지금 권한이 예상과 달라 아무것도 바꾸지 않았습니다. 예상에 없는 것: % / 없는 것: %',
      coalesce((select string_agg(x, ', ' order by x) from unnest(v_now) x where x <> all (v_want)), '-'),
      coalesce((select string_agg(x, ', ' order by x) from unnest(v_want) x where x <> all (v_now)), '-');
  end if;
  if to_regprocedure('public.board_meta()') is null or to_regprocedure('public.get_ranking()') is null or to_regclass('public.direct_messages') is null then
    raise exception '필요한 표나 함수가 없습니다. 프로젝트가 맞는지 확인해 주세요.';
  end if;
end;
$$;

revoke execute on function
  public.get_ranking(), public.save_progress(jsonb, bigint, boolean, jsonb),
  public.dm_inbox(), public.dm_mark_read(uuid), public.dm_send(uuid, uuid, text), public.dm_thread(uuid, timestamptz, uuid), public.dm_unread(), public.member_count()
from public, anon, authenticated;
-- 표 권한을 거두면 열 단위 권한도 함께 거둬진다
revoke all on public.profiles, public.progress, public.direct_messages, public.dm_read_cursors, public.dm_push_subscriptions from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages') then
    execute 'alter publication supabase_realtime drop table public.direct_messages';
  end if;
  if exists (
    select x.kind || ' ' || x.name || ' ' || case when x.grantee = 0 then 'PUBLIC' else x.grantee::regrole::text end || ' ' || x.privilege_type || case when x.is_grantable then '*' else '' end as v
    from (
      select 'table' as kind, c.relname::text as name, a.grantee, a.privilege_type, a.is_grantable from pg_class c, aclexplode(c.relacl) a
        where c.relnamespace = 'public'::regnamespace and c.relname in ('profiles', 'progress', 'direct_messages', 'dm_read_cursors', 'dm_push_subscriptions')
      union all
      select 'column', c.relname || '.' || t.attname, a.grantee, a.privilege_type, a.is_grantable from pg_class c join pg_attribute t on t.attrelid = c.oid and not t.attisdropped, aclexplode(t.attacl) a
        where c.relnamespace = 'public'::regnamespace and c.relname in ('profiles', 'progress', 'direct_messages', 'dm_read_cursors', 'dm_push_subscriptions')
      union all
      select 'function', p.proname || '(' || oidvectortypes(p.proargtypes) || ')', a.grantee, a.privilege_type, a.is_grantable from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
        where p.pronamespace = 'public'::regnamespace and p.proname in ('get_ranking', 'save_progress', 'member_count', 'dm_inbox', 'dm_mark_read', 'dm_send', 'dm_thread', 'dm_unread')
    ) x where x.grantee in (0, 'anon'::regrole, 'authenticated'::regrole)
  ) then
    raise exception '닫히지 않은 권한이 남아 모두 취소했습니다.';
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';
select '예전 로그인 기능 닫기 완료' as "결과";
