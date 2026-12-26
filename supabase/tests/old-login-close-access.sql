-- old-login-close.sql 적용 후 SQL Editor에서 실행하는 권한 검사. 검사 자료는 마지막 ROLLBACK으로 모두 되돌립니다.
-- 오류가 나면 ROLLBACK;을 실행하고 오류 메시지를 확인하세요. private-inquiry.sql과 device-block.sql이 먼저 적용되어 있어야 합니다.
begin;

insert into auth.users(id, email) values ('00000000-0000-4000-8000-00000000fa01', 'old-login-test-a@example.invalid'), ('00000000-0000-4000-8000-00000000fa02', 'old-login-test-b@example.invalid'), ('00000000-0000-4000-8000-00000000fa03', 'old-login-test-admin@example.invalid');
-- 운영자 계정에는 일부러 프로필을 만들지 않는다: 운영자 로그인은 프로필에 기대지 않는다
insert into public.profiles(id, username, nickname) values ('00000000-0000-4000-8000-00000000fa01', 'ltest_a', '로그인검사A'), ('00000000-0000-4000-8000-00000000fa02', 'ltest_b', '로그인검사B');
insert into public.board_admins(user_id) values ('00000000-0000-4000-8000-00000000fa03');
insert into public.progress(user_id, data) values ('00000000-0000-4000-8000-00000000fa01', '{"version":1,"completions":[]}');
insert into public.direct_messages(id, sender_id, recipient_id, body) values ('00000000-0000-4000-8000-00000000fb01', '00000000-0000-4000-8000-00000000fa02', '00000000-0000-4000-8000-00000000fa01', '검사 메시지');

-- 하나씩 실제로 불러 보고 "권한 없음"으로 거절되는지 본다
create function pg_temp.expect_closed(p_who text) returns void language plpgsql as $$
declare v_call text; v_denied boolean;
begin
  foreach v_call in array array[
    'select * from public.get_ranking()', 'select public.member_count()',
    $q$select public.save_progress('{"version":1,"completions":[]}'::jsonb, 0, true, null)$q$,
    'select * from public.dm_inbox()', 'select * from public.dm_unread()',
    $q$select * from public.dm_thread('00000000-0000-4000-8000-00000000fa02')$q$, $q$select public.dm_mark_read('00000000-0000-4000-8000-00000000fb01')$q$,
    $q$select public.dm_send(gen_random_uuid(), '00000000-0000-4000-8000-00000000fa02', 'x')$q$,
    'select id from public.profiles', $q$update public.profiles set nickname = 'x'$q$, $q$update public.profiles set avatar = 'x', title = 'x', status_msg = 'x'$q$,
    'select user_id from public.progress', 'delete from public.progress',
    'select id from public.direct_messages', $q$insert into public.direct_messages(id, recipient_id, body) values (gen_random_uuid(), '00000000-0000-4000-8000-00000000fa02', 'x')$q$,
    'select peer_id from public.dm_read_cursors', $q$insert into public.dm_read_cursors(peer_id, last_read_at, last_read_id) values ('00000000-0000-4000-8000-00000000fa02', now(), gen_random_uuid())$q$, 'update public.dm_read_cursors set last_read_at = now()',
    'select endpoint from public.dm_push_subscriptions', 'delete from public.dm_push_subscriptions', $q$insert into public.dm_push_subscriptions(endpoint, p256dh, auth_key) values ('x', 'x', 'x')$q$
  ] loop
    v_denied := false;
    begin execute v_call; exception when insufficient_privilege then v_denied := sqlerrm like 'permission denied%'; end;
    assert v_denied, p_who || ': 닫히지 않음 ' || v_call;
  end loop;
end;
$$;
grant execute on function pg_temp.expect_closed(text) to anon, authenticated;

-- 일반 계정
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000fa01', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000fa01","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.expect_closed('일반 계정');
do $$ begin assert not (public.board_meta()->>'is_admin')::boolean, '일반 계정을 운영자로 봄'; end; $$;
reset role;

-- 방문자: 닫혀 있고, 문의와 공지는 된다
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
select pg_temp.expect_closed('방문자');
select public.notice_list();
-- 문의와 차단 번호는 이 검사 동안만 설정값에 적어 둔다(임시 표를 만들면 Supabase가 경고 창을 띄운다)
select set_config('login_test.inquiry', public.anon_board_create(repeat('d', 64), gen_random_uuid(), '익명', 'etc', 'lemon', 'LOGIN_TEST', '본문', true, null)::text, true);
reset role;

-- 운영자: 로그인 확인, 문의 읽기와 답변, 차단과 풀기, 공지가 모두 된다. 예전 기능은 운영자에게도 닫혀 있다
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000fa03', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000fa03","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.expect_closed('운영자');
do $$
declare v_id uuid := current_setting('login_test.inquiry')::uuid;
begin
  assert (public.board_meta()->>'is_admin')::boolean and public.board_is_admin(), '운영자 로그인 확인이 막힘';
  assert strpos(public.anon_board_admin_list(0, 'all', 'LOGIN_TEST')::text, 'LOGIN_TEST') > 0 and strpos(public.anon_board_admin_get(v_id, 0)::text, 'LOGIN_TEST') > 0, '운영자가 문의를 읽을 수 없음';
  perform public.anon_board_admin_reply(gen_random_uuid(), v_id, 'LOGIN_TEST_ANSWER');
  perform set_config('login_test.block', public.anon_board_admin_block(v_id)::text, true);
  perform public.notice_delete(public.notice_save(null, '검사 공지', '본문', false, gen_random_uuid()));
end;
$$;
reset role;

-- 보낸 기기: 답변이 보이고, 차단된 동안만 보낼 수 없다
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare v_id uuid := current_setting('login_test.inquiry')::uuid; v_code text;
begin
  assert strpos(public.anon_board_get(repeat('d', 64), v_id, 0)::text, 'LOGIN_TEST_ANSWER') > 0, '답변이 안 보임';
  begin perform public.anon_board_reply(repeat('d', 64), gen_random_uuid(), v_id, '익명', '이어 씀'); exception when others then v_code := sqlstate || sqlerrm; end;
  assert v_code = 'PT403blocked', '차단이 되지 않음';
end;
$$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000fa03', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000fa03","role":"authenticated"}', true);
set local role authenticated;
select public.anon_board_admin_unblock(current_setting('login_test.block')::uuid);
reset role;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
select public.anon_board_reply(repeat('d', 64), gen_random_uuid(), current_setting('login_test.inquiry')::uuid, '익명', '풀린 뒤');
reset role;

-- 자료는 그대로 있고, 서버 내부용 권한(가입과 계정 삭제 함수)도 그대로다
do $$
begin
  assert exists (select 1 from public.progress where user_id = '00000000-0000-4000-8000-00000000fa01') and exists (select 1 from public.direct_messages where id = '00000000-0000-4000-8000-00000000fb01'), '자료가 사라짐';
  assert has_table_privilege('service_role', 'public.profiles', 'select, insert'), '가입 함수가 쓰는 권한이 사라짐';
  assert not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages'), '메시지가 실시간 전달에 남음';
end;
$$;

rollback;
select '예전 로그인 기능 닫기 권한 검사 통과(검사 자료는 모두 되돌림)' as "결과";
