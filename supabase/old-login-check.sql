-- 예전 로그인 기능이 지금 누구에게 열려 있는지 보기만 합니다. 아무것도 바꾸지 않으며 닫기 전과 뒤에 모두 쓸 수 있습니다.
-- 닫기 전에는 "열린 권한"이 30줄, 닫은 뒤에는 한 줄도 없어야 합니다. "실시간 전달"은 닫은 뒤 "빠짐"이어야 합니다.
-- 메시지 내용이나 닉네임은 보여 주지 않고 개수만 셉니다.
select '열린 권한' as "종류", v as "내용" from (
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
  ) n
union all
select '실시간 전달', case when exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages') then '1:1 메시지 표가 들어 있음' else '빠짐' end
union all
select '운영자 로그인', case when has_function_privilege('authenticated', 'public.board_meta()', 'execute') and has_function_privilege('authenticated', 'public.board_is_admin()', 'execute') then '됨' else '막힘(되돌려야 함)' end
union all
select '남은 자료', '계정 ' || (select count(*) from public.profiles) || ', 학습 기록 ' || (select count(*) from public.progress) || ', 메시지 ' || (select count(*) from public.direct_messages)
  || ', 읽음 기록 ' || (select count(*) from public.dm_read_cursors) || ', 알림 기기 ' || (select count(*) from public.dm_push_subscriptions)
order by 1, 2;
