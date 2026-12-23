-- anon-board.sql 적용 후 SQL Editor에서 실행하는 익명 게시판 권한 검사.
-- 검사용 계정·글·답글·신고는 마지막 ROLLBACK으로 모두 되돌립니다. 기존 글은 바꾸지 않습니다.
-- 오류가 나면 ROLLBACK;을 실행하고 오류 메시지를 확인하세요.
begin;

insert into auth.users(id, email) values
  ('00000000-0000-4000-8000-00000000ca01', 'anon-board-test-user@example.invalid'),
  ('00000000-0000-4000-8000-00000000ca02', 'anon-board-test-admin@example.invalid');
insert into public.board_admins(user_id) values ('00000000-0000-4000-8000-00000000ca02');
create temporary table anon_test_ids(kind text primary key, id uuid);
grant select, insert on anon_test_ids to anon, authenticated;

-- ── 기기 A(로그인 없음) ──
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
insert into anon_test_ids values
  ('public', public.anon_board_create(repeat('a', 64), '00000000-0000-4000-8000-00000000cb01', '졸린 판다', 'question', 'lemon', '공개 검사', '공개 본문', false, null)),
  ('private', public.anon_board_create(repeat('a', 64), '00000000-0000-4000-8000-00000000cb02', '졸린 판다', 'question', 'rose', 'ANON_SECRET_T91', 'ANON_SECRET_B91', true, '프로젝트 · 1번 문제'));
do $$
declare v_id uuid; v_denied boolean; v_sql text;
begin
  v_id := public.anon_board_create(repeat('a', 64), '00000000-0000-4000-8000-00000000cb02', '졸린 판다', 'question', 'rose', 'ANON_SECRET_T91', 'ANON_SECRET_B91', true, '프로젝트 · 1번 문제');
  assert v_id = (select id from anon_test_ids where kind = 'private'), '재전송으로 글 중복 생성';
  assert public.anon_board_get(repeat('a', 64), v_id, 0)->'post'->>'body' = 'ANON_SECRET_B91', '쓴 기기는 비공개 글을 읽어야 함';
  assert strpos(public.anon_board_get(repeat('a', 64), v_id, 0)::text, repeat('a', 64)) = 0, '기기 값이 응답에 있음';
  assert public.anon_board_get(repeat('a', 64), v_id, 0)::text !~ 'device|hash|operator_id', '내부 값이 응답에 있음';

  -- 표와 안쪽 함수, 운영자 함수는 직접 쓸 수 없다
  foreach v_sql in array array[
    'select * from public.anon_board_posts', 'select * from public.anon_board_replies', 'select * from public.anon_board_reports', 'select * from public.anon_board_events',
    'delete from public.anon_board_posts', 'select public.anon_board_device(repeat(''a'', 64), true)', 'select public.anon_board_count(''post'', ''x'')', 'select public.anon_board_lock()',
    'select nextval(''public.anon_board_events_id_seq'')', 'select setval(''public.anon_board_events_id_seq'', 1)',
    'select public.anon_board_admin_list(0, ''all'', '''')', 'select public.anon_board_admin_delete(''post'', gen_random_uuid())'
  ] loop
    v_denied := false;
    begin execute v_sql; exception when insufficient_privilege then v_denied := true; end;
    assert v_denied, '로그인 없이 허용됨: ' || v_sql;
  end loop;

  -- 잘못된 입력: 운영자 사칭 닉네임, 짧은 기기 값, 없는 유형, 긴 제목
  foreach v_sql in array array[
    'select public.anon_board_create(repeat(''e'', 64), gen_random_uuid(), ''운영자'', ''question'', ''sky'', ''t'', ''b'', false, null)',
    'select public.anon_board_create(''abc'', gen_random_uuid(), ''졸린 판다'', ''question'', ''sky'', ''t'', ''b'', false, null)',
    'select public.anon_board_create(repeat(''e'', 64), gen_random_uuid(), ''졸린 판다'', ''admin'', ''sky'', ''t'', ''b'', false, null)',
    'select public.anon_board_create(repeat(''e'', 64), gen_random_uuid(), ''졸린 판다'', ''question'', ''sky'', repeat(''가'', 81), ''b'', false, null)'
  ] loop
    v_denied := false;
    begin execute v_sql; exception when invalid_parameter_value or check_violation then v_denied := true; end;
    assert v_denied, '잘못된 입력 허용: ' || v_sql;
  end loop;

  -- 직접 적은 닉네임: 규칙에 맞으면 앞뒤 공백을 없애고 저장, 사칭·특수 문자·보이지 않는 문자는 글과 답글 모두 거부
  v_id := public.anon_board_reply(repeat('a', 64), gen_random_uuid(), (select id from anon_test_ids where kind = 'public'), ' Cloud 토끼 7 ', '닉네임 검사');
  assert strpos(public.anon_board_get(repeat('a', 64), (select id from anon_test_ids where kind = 'public'), 0)::text, '"Cloud 토끼 7"') > 0, '직접 적은 닉네임이 저장되지 않음';
  perform public.anon_board_delete(repeat('a', 64), 'reply', v_id);
  foreach v_sql in array array['운영자', '운 영 자', '졸린 관리자', '공식 계정', 'AdMin', 'a d m i n', 'StackTory', 'Operator 1', '가', repeat('가', 13), '졸린  판다', '졸린' || chr(9) || '판다', '졸린' || chr(10), '졸린' || chr(8203) || '판다', chr(12644) || chr(12644), 'ＡＢ', '판다!', '', null] loop
    v_denied := false;
    begin perform public.anon_board_create(repeat('e', 64), gen_random_uuid(), v_sql, 'etc', 'sky', 't', 'b', false, null); exception when invalid_parameter_value then v_denied := sqlerrm = 'bad_nickname'; end;
    assert v_denied, '글에 쓸 수 없는 닉네임 허용: ' || coalesce(v_sql, 'null');
    v_denied := false;
    begin perform public.anon_board_reply(repeat('e', 64), gen_random_uuid(), (select id from anon_test_ids where kind = 'public'), v_sql, 'b'); exception when invalid_parameter_value then v_denied := sqlerrm = 'bad_nickname'; end;
    assert v_denied, '답글에 쓸 수 없는 닉네임 허용: ' || coalesce(v_sql, 'null');
  end loop;
end;
$$;

-- ── 기기 B ──
do $$
declare v_denied boolean; v_public uuid := (select id from anon_test_ids where kind = 'public'); v_private uuid := (select id from anon_test_ids where kind = 'private'); v_reply uuid;
begin
  assert strpos(public.anon_board_list(repeat('b', 64), 0, 'all', false, 'ANON_SECRET')::text, 'ANON_SECRET') = 0, '비공개 글 검색 유출';
  assert strpos(public.anon_board_list('', 0, 'all', false, 'ANON_SECRET')::text, 'ANON_SECRET') = 0, '기기 값 없는 방문자에게 비공개 글 유출';
  v_denied := false;
  begin perform public.anon_board_get(repeat('b', 64), v_private, 0); exception when no_data_found then v_denied := true; end;
  assert v_denied, '남의 비공개 글 읽기 허용';
  v_denied := false;
  begin perform public.anon_board_reply(repeat('b', 64), gen_random_uuid(), v_private, '졸린 판다', '침입'); exception when no_data_found then v_denied := true; end;
  assert v_denied, '남의 비공개 글 답글 허용';
  v_denied := false;
  begin perform public.anon_board_delete(repeat('b', 64), 'post', v_public); exception when no_data_found then v_denied := true; end;
  assert v_denied, '남의 글 삭제 허용';

  v_reply := public.anon_board_reply(repeat('b', 64), gen_random_uuid(), v_public, '용감한 펭귄', '답글');
  insert into anon_test_ids values ('reply', v_reply);
  -- 기기 C가 신고하면 C에게만 가려진다. 두 번 신고해도 오류 없이 한 번으로 센다
  perform public.anon_board_report(repeat('c', 64), 'reply', v_reply);
  perform public.anon_board_report(repeat('c', 64), 'reply', v_reply);
  assert jsonb_array_length(public.anon_board_get(repeat('c', 64), v_public, 0)->'replies') = 0, '신고한 기기에 답글이 보임';
  assert jsonb_array_length(public.anon_board_get(repeat('a', 64), v_public, 0)->'replies') = 1, '신고만으로 모두에게 가려짐';

  -- 한 기기는 10분에 글 3개까지
  for i in 1..3 loop
    perform public.anon_board_create(repeat('d', 64), gen_random_uuid(), '졸린 판다', 'etc', 'mint', '횟수 검사', '본문', false, null);
  end loop;
  v_denied := false;
  begin perform public.anon_board_create(repeat('d', 64), gen_random_uuid(), '졸린 판다', 'etc', 'mint', '횟수 검사', '본문', false, null); exception when sqlstate 'PT429' then v_denied := true; end;
  assert v_denied, '횟수 제한이 동작하지 않음';
end;
$$;
reset role;
do $$
begin
  assert (select count(*) from public.anon_board_reports where reply_id = (select id from anon_test_ids where kind = 'reply')) = 1, '같은 기기 신고가 여러 번 저장됨';
  assert not exists (select 1 from public.anon_board_posts where device_hash = repeat('a', 64)), '기기 값을 해시하지 않고 저장함';
end;
$$;

-- ── 관리자가 아닌 로그인 계정 ──
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000ca01', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000ca01","role":"authenticated"}', true);
set local role authenticated;
do $$
declare v_denied boolean; v_sql text;
begin
  foreach v_sql in array array[
    'select public.anon_board_admin_list(0, ''all'', '''')',
    'select public.anon_board_admin_get((select id from anon_test_ids where kind = ''private''), 0)',
    'select public.anon_board_admin_reply(gen_random_uuid(), (select id from anon_test_ids where kind = ''public''), ''사칭'')',
    'select public.anon_board_admin_status((select id from anon_test_ids where kind = ''public''), ''answered'')',
    'select public.anon_board_admin_hide(''post'', (select id from anon_test_ids where kind = ''public''), true)',
    'select public.anon_board_admin_delete(''post'', (select id from anon_test_ids where kind = ''public''))'
  ] loop
    v_denied := false;
    begin execute v_sql; exception when insufficient_privilege then v_denied := true; end;
    assert v_denied, '일반 계정에 허용됨: ' || v_sql;
  end loop;
end;
$$;
reset role;

-- ── 운영자 ──
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000ca02', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000ca02","role":"authenticated"}', true);
set local role authenticated;
do $$
declare v_public uuid := (select id from anon_test_ids where kind = 'public'); v_private uuid := (select id from anon_test_ids where kind = 'private');
begin
  assert public.anon_board_admin_get(v_private, 0)->'post'->>'body' = 'ANON_SECRET_B91', '운영자가 비공개 글을 못 읽음';
  assert strpos(public.anon_board_admin_list(0, 'reported', '공개 검사')::text, v_public::text) > 0, '신고된 글 목록에 없음';
  assert public.anon_board_admin_list(0, 'all', '')::text !~ 'device_hash', '운영자 응답에 기기 해시가 있음';
  perform public.anon_board_admin_reply('00000000-0000-4000-8000-00000000cb09', v_public, '운영자 답글');
  perform public.anon_board_admin_reply('00000000-0000-4000-8000-00000000cb09', v_public, '운영자 답글');
  assert (public.anon_board_admin_get(v_public, 0)->'post'->>'reply_count')::integer = 2, '운영자 답글 중복';
  assert public.anon_board_admin_get(v_public, 0)->'post'->>'status' = 'answered', '답변 완료로 바뀌지 않음';
  perform public.anon_board_admin_hide('post', v_public, true);
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare v_denied boolean := false; v_public uuid := (select id from anon_test_ids where kind = 'public');
begin
  begin perform public.anon_board_get(repeat('b', 64), v_public, 0); exception when no_data_found then v_denied := true; end;
  assert v_denied, '숨긴 글이 다른 기기에 보임';
  assert (public.anon_board_get(repeat('a', 64), v_public, 0)->'post'->>'is_hidden')::boolean, '쓴 기기에 숨김 표시가 없음';
  perform public.anon_board_delete(repeat('a', 64), 'post', v_public);
end;
$$;
reset role;

rollback;
select '익명 게시판 권한 검사 통과(검사 자료는 모두 되돌림)' as "결과";
