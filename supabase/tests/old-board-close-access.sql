-- old-board-close.sql 적용 후 SQL Editor에서 실행하는 권한 검사. 검사 자료는 마지막 ROLLBACK으로 모두 되돌립니다.
-- 오류가 나면 ROLLBACK;을 실행하고 오류 메시지를 확인하세요. private-inquiry.sql은 실행했든 안 했든 상관없습니다.
-- (이 뒤로 옛 게시판의 board-access.sql과 board-replies.sql 검사는 열린 게시판을 기대하므로 통과하지 않습니다)
begin;

insert into auth.users(id, email) values
  ('00000000-0000-4000-8000-00000000ea01', 'old-board-test-a@example.invalid'),
  ('00000000-0000-4000-8000-00000000ea02', 'old-board-test-b@example.invalid'),
  ('00000000-0000-4000-8000-00000000ea03', 'old-board-test-admin@example.invalid');
insert into public.profiles(id, username, nickname) values
  ('00000000-0000-4000-8000-00000000ea01', 'otest_a', '옛검사A'),
  ('00000000-0000-4000-8000-00000000ea02', 'otest_b', '옛검사B'),
  ('00000000-0000-4000-8000-00000000ea03', 'otest_admin', '옛검사운영자');
insert into public.board_admins(user_id) values ('00000000-0000-4000-8000-00000000ea03');
-- 옛 공개 글과 비밀글(A), 공개 댓글(B)
insert into public.board_posts(id, author_id, request_id, title, body, category, color, is_secret) values
  ('00000000-0000-4000-8000-00000000eb01', '00000000-0000-4000-8000-00000000ea01', gen_random_uuid(), 'OLD_BOARD_T55', '옛 본문', 'inquiry', 'lemon', false),
  ('00000000-0000-4000-8000-00000000eb02', '00000000-0000-4000-8000-00000000ea01', gen_random_uuid(), 'OLD_SECRET_T55', '옛 비밀 본문', 'bug', 'rose', true);
insert into public.board_comments(id, post_id, author_id, request_id, body) values
  ('00000000-0000-4000-8000-00000000ec01', '00000000-0000-4000-8000-00000000eb01', '00000000-0000-4000-8000-00000000ea02', gen_random_uuid(), '옛 댓글');
create temporary table old_board_test_ids(kind text primary key, id uuid);
grant select, insert on old_board_test_ids to anon, authenticated;

-- 함수마다 실제로 불러 보고 "권한 없음"으로 거절되는지 본다
create function pg_temp.expect_closed(p_who text) returns void language plpgsql as $$
declare v_call text; v_denied boolean;
begin
  foreach v_call in array array[
    $q$select public.board_list()$q$,
    $q$select public.board_get('00000000-0000-4000-8000-00000000eb01')$q$,
    $q$select public.board_create('새 글', '본문', 'inquiry', 'lemon', false, gen_random_uuid())$q$,
    $q$select public.board_comment('00000000-0000-4000-8000-00000000eb01', '새 댓글', false, gen_random_uuid())$q$,
    $q$select public.board_delete_post('00000000-0000-4000-8000-00000000eb01')$q$,
    $q$select public.board_delete_comment('00000000-0000-4000-8000-00000000ec01')$q$,
    $q$select public.board_status('00000000-0000-4000-8000-00000000eb01', 'answered')$q$,
    $q$select public.board_reply('00000000-0000-4000-8000-00000000ec01', '새 답글', false, gen_random_uuid())$q$,
    $q$insert into public.board_posts(author_id, request_id, title, body, category, color) values (auth.uid(), gen_random_uuid(), 'x', 'x', 'bug', 'lemon')$q$,
    $q$update public.board_posts set title = 'x'$q$,
    $q$delete from public.board_comments$q$
  ] loop
    v_denied := false;
    begin execute v_call;
    exception
      when insufficient_privilege then v_denied := sqlerrm like 'permission denied%';
      when undefined_function then v_denied := v_call like '%board_reply%'; -- board-replies.sql을 실행하지 않은 서버
    end;
    assert v_denied, p_who || ': 닫히지 않음 ' || v_call;
  end loop;
end;
$$;
grant execute on function pg_temp.expect_closed(text) to anon, authenticated;

-- 글쓴이 A와 다른 계정 B: 자기 글까지 포함해 읽을 수도 쓸 수도 없다
do $$
declare v_who text;
begin
  foreach v_who in array array['00000000-0000-4000-8000-00000000ea01', '00000000-0000-4000-8000-00000000ea02'] loop
    perform set_config('request.jwt.claim.sub', v_who, true), set_config('request.jwt.claims', json_build_object('sub', v_who, 'role', 'authenticated')::text, true);
    set local role authenticated;
    assert not exists (select 1 from public.board_posts), '일반 계정이 옛 글을 읽음';
    assert not exists (select 1 from public.board_comments), '일반 계정이 옛 댓글을 읽음';
    perform pg_temp.expect_closed('일반 계정');
    assert not (public.board_meta()->>'is_admin')::boolean, '일반 계정을 운영자로 봄';
    reset role;
  end loop;
end;
$$;

-- 로그인하지 않은 방문자: 옛 게시판은 닫혀 있고, 문의 보내기와 공지 읽기는 된다
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare v_denied boolean := false; v_id uuid;
begin
  begin perform 1 from public.board_posts; exception when insufficient_privilege then v_denied := true; end;
  assert v_denied, '방문자가 옛 글 표에 접근함';
  perform pg_temp.expect_closed('방문자');
  perform public.notice_list();
  v_id := public.anon_board_create(repeat('e', 64), gen_random_uuid(), '익명', 'etc', 'lemon', '새 문의', '본문', true, null);
  insert into old_board_test_ids values ('inquiry', v_id);
  perform public.anon_board_reply(repeat('e', 64), gen_random_uuid(), v_id, '익명', '이어 쓰기');
end;
$$;
reset role;

-- 운영자: 로그인 확인, 옛 글 읽기, 문의 답변, 공지 쓰기가 모두 된다
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000ea03', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000ea03","role":"authenticated"}', true);
set local role authenticated;
do $$
declare v_id uuid := (select id from old_board_test_ids where kind = 'inquiry');
begin
  assert (public.board_meta()->>'is_admin')::boolean and public.board_is_admin(), '운영자 페이지 로그인 확인이 막힘';
  assert (select count(*) from public.board_posts where title in ('OLD_BOARD_T55', 'OLD_SECRET_T55')) = 2, '운영자가 옛 글을 읽을 수 없음';
  assert exists (select 1 from public.board_comments where body = '옛 댓글'), '운영자가 옛 댓글을 읽을 수 없음';
  perform public.anon_board_admin_list(0, 'all', '');
  assert strpos(public.anon_board_admin_get(v_id, 0)::text, '이어 쓰기') > 0, '운영자가 문의를 읽을 수 없음';
  perform public.anon_board_admin_reply(gen_random_uuid(), v_id, 'OPERATOR_REPLY_55');
  perform public.notice_delete(public.notice_save(null, '검사 공지', '본문', false, gen_random_uuid()));
end;
$$;
reset role;

-- 문의를 보낸 기기에 운영자 답변이 보인다
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare v jsonb := public.anon_board_get(repeat('e', 64), (select id from old_board_test_ids where kind = 'inquiry'), 0);
begin
  assert strpos(v::text, 'OPERATOR_REPLY_55') > 0 and v->'post'->>'status' = 'answered', '운영자 답변이 안 보임';
end;
$$;
reset role;

rollback;
select '옛 게시판 닫기 권한 검사 통과(검사 자료는 모두 되돌림)' as "결과";
