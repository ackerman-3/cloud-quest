-- private-inquiry.sql 적용 후 SQL Editor에서 실행하는 권한 검사. 검사 자료는 마지막 ROLLBACK으로 모두 되돌립니다.
-- 오류가 나면 ROLLBACK;을 실행하고 오류 메시지를 확인하세요. (이 뒤로 anon-board-access.sql은 공개 글을 기대하므로 통과하지 않습니다)
begin;

insert into auth.users(id, email) values ('00000000-0000-4000-8000-00000000da02', 'inquiry-test-admin@example.invalid');
insert into public.board_admins(user_id) values ('00000000-0000-4000-8000-00000000da02');
create temporary table inquiry_test_ids(kind text primary key, id uuid);
grant select, insert on inquiry_test_ids to anon, authenticated;
-- 예전 공개 글(기기 a)과 다른 사용자(기기 b)의 답글을 흉내 낸다
with p as (
  insert into public.anon_board_posts(device_hash, request_id, nickname, title, body, category, color, is_private)
  values (encode(sha256(convert_to(repeat('a', 64), 'UTF8')), 'hex'), gen_random_uuid(), '졸린 판다', 'OLD_PUBLIC_T77', 'OLD_PUBLIC_B77', 'question', 'lemon', false) returning id
) insert into inquiry_test_ids select 'old', id from p;
insert into public.anon_board_replies(post_id, device_hash, request_id, nickname, body)
  select id, encode(sha256(convert_to(repeat('b', 64), 'UTF8')), 'hex'), gen_random_uuid(), '다른 사람', 'OTHER_REPLY_77' from inquiry_test_ids where kind = 'old';

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000da02', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000da02","role":"authenticated"}', true);
set local role authenticated;
select public.anon_board_admin_reply(gen_random_uuid(), (select id from inquiry_test_ids where kind = 'old'), 'OPERATOR_REPLY_77');
reset role;

select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
set local role anon;
do $$
declare v_old uuid := (select id from inquiry_test_ids where kind = 'old'); v_new uuid; v_text text; v_dev text; v_denied boolean;
begin
  -- 쓴 기기: 예전 공개 글과 운영자 답변은 보이고 다른 사용자의 답글과 그 수는 없다
  v_text := public.anon_board_get(repeat('a', 64), v_old, 0)::text;
  assert strpos(v_text, 'OLD_PUBLIC_B77') > 0 and strpos(v_text, 'OPERATOR_REPLY_77') > 0, '내 예전 글이나 운영자 답변이 안 보임';
  assert strpos(v_text, 'OTHER_REPLY_77') = 0 and strpos(v_text, '다른 사람') = 0, '다른 사용자의 답글이 보임';
  assert (public.anon_board_get(repeat('a', 64), v_old, 0)->'post'->>'reply_count')::integer = 1, '답글 수에 다른 사용자가 포함됨';
  assert (public.anon_board_list(repeat('a', 64), 0, 'all', true, 'OLD_PUBLIC')->'posts'->0->>'reply_count')::integer = 1, '목록 답글 수에 다른 사용자가 포함됨';

  -- 다른 기기와 기기 값이 없는 방문자: 목록, 검색, 읽기, 답글, 신고 모두 안 됨
  foreach v_dev in array array[repeat('b', 64), ''] loop
    assert jsonb_array_length(public.anon_board_list(v_dev, 0, 'all', false, 'OLD_PUBLIC')->'posts') = 0, '남의 예전 공개 글이 목록에 있음';
    v_denied := false;
    begin perform public.anon_board_get(v_dev, v_old, 0); exception when no_data_found then v_denied := true; end;
    assert v_denied, '남의 예전 공개 글을 읽을 수 있음';
  end loop;
  assert jsonb_array_length(public.anon_board_list('', 0, 'all', false, '')->'posts') = 0, '기기 값 없이 글이 보임';
  v_denied := false;
  begin perform public.anon_board_reply(repeat('b', 64), gen_random_uuid(), v_old, '졸린 판다', '침입'); exception when no_data_found then v_denied := true; end;
  assert v_denied, '남의 글에 답글을 쓸 수 있음';
  v_denied := false;
  begin perform public.anon_board_report(repeat('b', 64), 'post', v_old); exception when insufficient_privilege then v_denied := true; end;
  assert v_denied, '신고가 열려 있음';

  -- 예전 앱이 공개로 보내도 비공개로 저장되고, 다시 보내도 한 번만 등록된다
  v_new := public.anon_board_create(repeat('b', 64), '00000000-0000-4000-8000-00000000db01', '졸린 판다', 'etc', 'lemon', '새 문의', '본문', false, null);
  assert v_new = public.anon_board_create(repeat('b', 64), '00000000-0000-4000-8000-00000000db01', '졸린 판다', 'etc', 'lemon', '새 문의', '본문', false, null), '재전송으로 중복 생성';
  assert (public.anon_board_get(repeat('b', 64), v_new, 0)->'post'->>'is_private')::boolean, '공개로 저장됨';
  perform public.anon_board_reply(repeat('b', 64), gen_random_uuid(), v_new, '익명', '이어 쓰기');
  assert jsonb_array_length(public.anon_board_get(repeat('b', 64), v_new, 0)->'replies') = 1, '이어 쓴 글이 안 보임';
  perform public.anon_board_delete(repeat('b', 64), 'post', v_new);
end;
$$;
reset role;

-- 운영자에게는 예전 공개 글과 모든 답글이 그대로 보인다
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000da02', true), set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000da02","role":"authenticated"}', true);
set local role authenticated;
do $$
declare v jsonb := public.anon_board_admin_get((select id from inquiry_test_ids where kind = 'old'), 0);
begin
  assert jsonb_array_length(v->'replies') = 2 and strpos(v::text, 'OTHER_REPLY_77') > 0, '운영자에게 답글이 다 보이지 않음';
  assert not (v->'post'->>'is_private')::boolean, '예전 글의 공개 표시가 바뀜';
end;
$$;
reset role;

rollback;
select '운영자 문의 권한 검사 통과(검사 자료는 모두 되돌림)' as "결과";
