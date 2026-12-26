-- device-block.sql 적용 후 SQL Editor에서 실행하는 권한 검사. 검사 자료는 마지막 ROLLBACK으로 모두 되돌립니다.
-- 오류가 나면 ROLLBACK;을 실행하고 오류 메시지를 확인하세요.
begin;

insert into auth.users(id, email) values ('00000000-0000-4000-8000-00000000eb01', 'block-test-admin@example.invalid'), ('00000000-0000-4000-8000-00000000eb02', 'block-test-user@example.invalid');
insert into public.board_admins(user_id) values ('00000000-0000-4000-8000-00000000eb01');
create temporary table block_test_ids(kind text primary key, id uuid);
grant select, insert on block_test_ids to anon, authenticated;

-- 기기 a와 b가 문의를 하나씩 보낸다
set local role anon;
insert into block_test_ids select 'a', public.anon_board_create(repeat('a', 64), '00000000-0000-4000-8000-00000000eb11', '익명', 'etc', 'lemon', 'BLOCK_TEST_A', '본문', true, null);
insert into block_test_ids select 'b', public.anon_board_create(repeat('b', 64), '00000000-0000-4000-8000-00000000eb12', '익명', 'etc', 'lemon', 'BLOCK_TEST_B', '본문', true, null);

-- 로그인하지 않은 방문자와 운영자가 아닌 계정은 아무것도 못 한다
create function pg_temp.denied() returns void language plpgsql as $$
declare v_sql text; v_ok boolean;
begin
  foreach v_sql in array array[
    'select public.anon_board_admin_block((select id from block_test_ids where kind = ''a''))', 'select public.anon_board_admin_unblock(gen_random_uuid())',
    'select public.anon_board_admin_block_of((select id from block_test_ids where kind = ''a''))', 'select public.anon_board_admin_blocks(0)',
    'select * from public.anon_board_blocks', 'insert into public.anon_board_blocks(device_hash) values (repeat(''0'', 64))', 'delete from public.anon_board_blocks'] loop
    v_ok := false;
    begin execute v_sql; exception when insufficient_privilege then v_ok := true; end;
    assert v_ok, '운영자가 아닌데 실행됨: ' || v_sql;
  end loop;
end;
$$;
grant execute on function pg_temp.denied() to authenticated;
select pg_temp.denied();
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000eb02', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000eb02","role":"authenticated"}', true);
set local role authenticated;
select pg_temp.denied();
reset role;

-- 운영자: 답변하고 차단한다. 목록에는 기기 값이 없다
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000eb01', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000eb01","role":"authenticated"}', true);
set local role authenticated;
do $$
declare v_a uuid := (select id from block_test_ids where kind = 'a'); v_block uuid; v_list text; v_ok boolean := false;
begin
  perform public.anon_board_admin_reply(gen_random_uuid(), v_a, 'BLOCK_TEST_ANSWER');
  assert public.anon_board_admin_block_of(v_a) is null, '차단하기 전인데 차단됨';
  v_block := public.anon_board_admin_block(v_a);
  assert v_block = public.anon_board_admin_block(v_a) and v_block = public.anon_board_admin_block_of(v_a), '두 번 차단하면 번호가 달라짐';
  assert public.anon_board_admin_block_of((select id from block_test_ids where kind = 'b')) is null, '다른 기기까지 차단됨';
  v_list := public.anon_board_admin_blocks(0)::text;
  assert strpos(v_list, 'BLOCK_TEST_A') > 0, '목록에 없음';
  assert v_list !~ '[0-9a-f]{64}' and strpos(v_list, 'hash') = 0, '목록에 기기 값이 있음';
  perform public.anon_board_admin_reply(gen_random_uuid(), v_a, 'BLOCK_TEST_ANSWER_2');
  begin perform public.anon_board_admin_block(gen_random_uuid()); exception when no_data_found then v_ok := true; end;
  assert v_ok, '없는 문의로 차단됨';
  insert into block_test_ids values ('block', v_block);
end;
$$;
reset role;

-- 차단된 기기: 새 문의와 이어 쓰기만 거절되고, 답변은 보이며 자기 글을 지울 수 있다
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare v_a uuid := (select id from block_test_ids where kind = 'a'); v_b uuid := (select id from block_test_ids where kind = 'b'); v_code text; v_text text;
begin
  begin perform public.anon_board_create(repeat('a', 64), gen_random_uuid(), '익명', 'etc', 'lemon', '또 보냄', '본문', true, null); exception when others then v_code := sqlstate || sqlerrm; end;
  assert v_code = 'PT403blocked', '차단된 기기가 새 문의를 보냄: ' || coalesce(v_code, '');
  v_code := null;
  begin perform public.anon_board_reply(repeat('a', 64), gen_random_uuid(), v_a, '익명', '이어 씀'); exception when others then v_code := sqlstate || sqlerrm; end;
  assert v_code = 'PT403blocked', '차단된 기기가 이어 씀: ' || coalesce(v_code, '');
  assert v_a = public.anon_board_create(repeat('a', 64), '00000000-0000-4000-8000-00000000eb11', '익명', 'etc', 'lemon', 'BLOCK_TEST_A', '본문', true, null), '이미 받은 문의의 재전송이 거절됨';
  v_text := public.anon_board_get(repeat('a', 64), v_a, 0)::text;
  assert strpos(v_text, 'BLOCK_TEST_ANSWER_2') > 0, '받은 답변이 안 보임';
  assert jsonb_array_length(public.anon_board_list(repeat('a', 64), 0, 'all', true, 'BLOCK_TEST_A')->'posts') = 1, '보낸 문의가 목록에 없음';
  perform public.notice_list();
  -- 운영자 문의 규칙(private-inquiry.sql)은 그대로다
  assert jsonb_array_length(public.anon_board_list(repeat('b', 64), 0, 'all', false, 'BLOCK_TEST_A')->'posts') = 0, '남의 문의가 보임';
  perform public.anon_board_reply(repeat('b', 64), gen_random_uuid(), v_b, '익명', '차단 안 된 기기');
  v_b := public.anon_board_create(repeat('b', 64), gen_random_uuid(), '익명', 'etc', 'lemon', '공개로 보냄', '본문', false, null);
  assert (public.anon_board_get(repeat('b', 64), v_b, 0)->'post'->>'is_private')::boolean, '공개로 저장됨';
  perform public.anon_board_delete(repeat('a', 64), 'post', v_a);
  v_code := null;
  begin perform public.anon_board_create(repeat('a', 64), gen_random_uuid(), '익명', 'etc', 'lemon', '지우고 보냄', '본문', true, null); exception when others then v_code := sqlstate || sqlerrm; end;
  assert v_code = 'PT403blocked', '문의를 지우면 차단이 풀림';
end;
$$;
reset role;

-- 차단을 풀면 다시 보낼 수 있다
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000eb01', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000eb01","role":"authenticated"}', true);
set local role authenticated;
select public.anon_board_admin_unblock((select id from block_test_ids where kind = 'block'));
reset role;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
select public.anon_board_create(repeat('a', 64), gen_random_uuid(), '익명', 'etc', 'lemon', '풀린 뒤', '본문', true, null);
reset role;

rollback;
select '문의 차단 권한 검사 통과(검사 자료는 모두 되돌림)' as "결과";
