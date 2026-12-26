-- 초안입니다. 아직 실제 서버에서 실행하지 않았습니다. 순서와 확인 창은 SERVER-SETUP.md "예전 자료 지우기".
-- *** 되돌릴 수 없습니다. *** 로그인과 예전 게시판을 쓰던 때의 자료를 지웁니다.
--  · 지우는 것: 운영자가 아닌 계정, 그리고 표 8개의 모든 줄(profiles, progress, board_posts, board_comments, direct_messages, dm_read_cursors, dm_push_subscriptions, dm_push_sent). 표 8개에서는 운영자의 줄도 지웁니다.
--  · 남기는 것: 운영자 계정 2개와 로그인 방법, board_admins, 문의(anon_board_…) 전부, 공지(notices), 모든 표 구조와 함수와 정책.
-- 지우기 전에 운영자와 개수와 표 연결을 확인하고, 지운 뒤에 남길 것이 그대로인지 다시 확인합니다. 하나라도 다르면 모두 취소되어 아무것도 지워지지 않습니다.
-- 다시 실행해도 됩니다. 이미 지웠다면 지울 것이 없이 끝납니다.
begin;
set local lock_timeout = '10s';

do $$
declare
  -- 2026-12-26에 센 개수. 이보다 많으면 그사이 무언가 늘어난 것이므로 멈춘다. 적은 것은 괜찮다(오래된 메시지는 저절로 지워진다)
  v_max constant jsonb := '{"dm_push_sent":2,"dm_push_subscriptions":6,"dm_read_cursors":17,"direct_messages":2,"board_comments":7,"board_posts":3,"progress":12,"profiles":12}';
  -- 지우는 순서. 다른 표가 가리키는 표를 나중에 지운다
  v_order constant text[] := array['dm_push_sent','dm_push_subscriptions','dm_read_cursors','direct_messages','board_comments','board_posts','progress','profiles'];
  v_stop constant text := ' 아무것도 지우지 않았습니다. 이 글을 Claude에게 보여 주세요.';
  v_admins uuid[]; v_old uuid[];
  v_name text; v_n bigint; v_bad text;
  v_kept jsonb; v_auth jsonb; v_now jsonb;
begin
  -- 확인하는 동안 개수가 바뀌지 않게 한다. 문의는 끝날 때까지 읽기만 된다
  lock table public.dm_push_sent, public.dm_push_subscriptions, public.dm_read_cursors, public.direct_messages, public.board_comments, public.board_posts, public.progress, public.profiles in share row exclusive mode;
  lock table public.board_admins, public.notices, public.anon_board_posts, public.anon_board_replies, public.anon_board_reports, public.anon_board_events, public.anon_board_blocks in share mode;

  -- 1. 운영자 2명이 실제로 있는지
  select array_agg(user_id order by user_id) into v_admins from public.board_admins;
  if coalesce(cardinality(v_admins), 0) <> 2 or (select count(*) from auth.users where id = any(v_admins)) <> 2 then
    raise exception '운영자 계정이 정확히 2개가 아닙니다.%', v_stop;
  end if;

  -- 2. 지울 개수가 센 것과 같거나 적은지
  select coalesce(array_agg(id), '{}') into v_old from auth.users where id <> all(v_admins);
  if cardinality(v_old) > 10 then
    raise exception '지울 계정이 10개보다 많습니다(지금 %개).%', cardinality(v_old), v_stop;
  end if;
  if exists (select 1 from auth.users where id = any(v_old) and created_at >= timestamptz '2026-12-27 00:00+09') then
    raise exception '개수를 센 뒤에 새로 생긴 계정이 있습니다.%', v_stop;
  end if;
  foreach v_name in array v_order loop
    execute format('select count(*) from public.%I', v_name) into v_n;
    if v_n > (v_max->>v_name)::bigint then
      raise exception '% 표에 예상(%개)보다 많은 %개가 있습니다.%', v_name, v_max->>v_name, v_n, v_stop;
    end if;
  end loop;

  -- 3. 함께 지워지거나 바뀔 수 있는 다른 표가 없는지. auth 안의 표는 그 계정의 로그인 자료다
  select string_agg(distinct c.conrelid::regclass::text, ', ') into v_bad
  from pg_constraint c join pg_class t on t.oid = c.conrelid join pg_namespace s on s.oid = t.relnamespace
  where c.contype = 'f'
    and (c.confrelid = 'auth.users'::regclass or c.confrelid in (select ('public.' || x)::regclass from unnest(v_order) x))
    and s.nspname <> 'auth'
    and not (s.nspname = 'public' and (t.relname = any(v_order) or t.relname = 'board_admins' or (t.relname in ('notices', 'anon_board_replies') and c.confdeltype = 'n')));
  if v_bad is not null then
    raise exception '예상하지 못한 표가 연결되어 있습니다: %.%', v_bad, v_stop;
  end if;
  select string_agg(distinct g.tgrelid::regclass::text, ', ') into v_bad
  from pg_trigger g
  where not g.tgisinternal and g.tgtype & 8 = 8
    and (g.tgrelid = 'auth.users'::regclass or g.tgrelid in (select ('public.' || x)::regclass from unnest(v_order) x));
  if v_bad is not null then
    raise exception '지울 때 저절로 실행되는 기능이 있습니다: %.%', v_bad, v_stop;
  end if;

  -- 4. 남길 것의 지금 모습(표마다 개수와 내용의 지문). 글쓴이 연결 칸은 계정이 없어지면 비는 것이 맞아 뺀다
  v_kept := '{}';
  for v_name in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and relname <> all(v_order) order by relname loop
    execute format('select jsonb_build_array(count(*), md5(coalesce(string_agg(h, '''' order by h), ''''))) from (select md5((to_jsonb(t) - ''author_id'' - ''operator_id'')::text) as h from public.%I t) x', v_name) into v_now;
    v_kept := v_kept || jsonb_build_object(v_name, v_now);
  end loop;
  select jsonb_build_array((select jsonb_agg(md5(to_jsonb(u)::text) order by u.id) from auth.users u where u.id = any(v_admins)),
    (select jsonb_agg(md5(to_jsonb(i)::text) order by i.id::text) from auth.identities i where i.user_id = any(v_admins))) into v_auth;

  -- 5. 지우기
  foreach v_name in array v_order loop
    execute format('delete from public.%I', v_name);
  end loop;
  delete from auth.users where id = any(v_old) and id <> all(v_admins);

  -- 6. 지울 것은 없어지고 남길 것은 그대로인지
  foreach v_name in array v_order loop
    execute format('select count(*) from public.%I', v_name) into v_n;
    if v_n <> 0 then raise exception '% 표에 %개가 남았습니다. 모두 취소했습니다.%', v_name, v_n, v_stop; end if;
  end loop;
  if (select array_agg(id order by id) from auth.users) is distinct from v_admins
     or exists (select 1 from auth.identities where user_id <> all(v_admins)) then
    raise exception '남은 계정이 운영자 2명과 다릅니다. 모두 취소했습니다.%', v_stop;
  end if;
  select jsonb_build_array((select jsonb_agg(md5(to_jsonb(u)::text) order by u.id) from auth.users u where u.id = any(v_admins)),
    (select jsonb_agg(md5(to_jsonb(i)::text) order by i.id::text) from auth.identities i where i.user_id = any(v_admins))) into v_now;
  if v_now is distinct from v_auth then
    raise exception '운영자 계정이 바뀌었습니다. 모두 취소했습니다.%', v_stop;
  end if;
  for v_name in select jsonb_object_keys(v_kept) loop
    execute format('select jsonb_build_array(count(*), md5(coalesce(string_agg(h, '''' order by h), ''''))) from (select md5((to_jsonb(t) - ''author_id'' - ''operator_id'')::text) as h from public.%I t) x', v_name) into v_now;
    if v_now is distinct from v_kept->v_name then
      raise exception '남겨야 할 % 표가 바뀌었습니다. 모두 취소했습니다.%', v_name, v_stop;
    end if;
  end loop;
end $$;

commit;
select '예전 자료 삭제 완료' as "결과";
