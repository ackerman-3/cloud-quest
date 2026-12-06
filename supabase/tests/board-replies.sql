-- board-replies.sql 적용 후 SQL Editor에서 실행하는 답글(대댓글) 권한 검사.
-- 테스트 사용자·글·댓글은 마지막 ROLLBACK으로 모두 되돌립니다.
-- 오류가 나면 ROLLBACK;을 실행하고 오류 메시지를 확인하세요.
begin;

insert into auth.users(id,email) values
 ('00000000-0000-4000-8000-00000000ca01','reply-test-a@example.invalid'),
 ('00000000-0000-4000-8000-00000000ca02','reply-test-b@example.invalid'),
 ('00000000-0000-4000-8000-00000000ca03','reply-test-c@example.invalid'),
 ('00000000-0000-4000-8000-00000000ca04','reply-test-d@example.invalid'),
 ('00000000-0000-4000-8000-00000000ca05','reply-test-admin@example.invalid');
insert into public.profiles(id,username,nickname) values
 ('00000000-0000-4000-8000-00000000ca01','rtest_a','답글A'),
 ('00000000-0000-4000-8000-00000000ca02','rtest_b','답글B'),
 ('00000000-0000-4000-8000-00000000ca03','rtest_c','답글C'),
 ('00000000-0000-4000-8000-00000000ca04','rtest_d','답글D'),
 ('00000000-0000-4000-8000-00000000ca05','rtest_admin','답글운영자');
insert into public.board_admins(user_id) values('00000000-0000-4000-8000-00000000ca05');
create temporary table reply_ids(kind text primary key,id uuid);
grant select,insert on reply_ids to authenticated;

-- A: 공개 글, 비밀 글
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca01',true);
set local role authenticated;
insert into reply_ids values('post',public.board_create('답글 검사 글','본문','inquiry','lemon',false,gen_random_uuid()));
insert into reply_ids values('secret_post',public.board_create('답글 비밀 글','비밀 본문','bug','rose',true,gen_random_uuid()));
reset role;

-- B: 공개 댓글 하나, 비밀 댓글 하나
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca02',true);
set local role authenticated;
insert into reply_ids values('c_pub',public.board_comment((select id from reply_ids where kind='post'),'B 공개 댓글',false,gen_random_uuid()));
insert into reply_ids values('c_sec',public.board_comment((select id from reply_ids where kind='post'),'B_SECRET_COMMENT_R7',true,gen_random_uuid()));
reset role;

-- C: 공개 답글, 비밀 답글, 그 사이에 새 댓글
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca03',true);
set local role authenticated;
insert into reply_ids values('r_pub',public.board_reply((select id from reply_ids where kind='c_pub'),'C 공개 답글',false,'00000000-0000-4000-8000-00000000cb01'));
insert into reply_ids values('c_later',public.board_comment((select id from reply_ids where kind='post'),'C 나중 댓글',false,gen_random_uuid()));
insert into reply_ids values('r_sec',public.board_reply((select id from reply_ids where kind='c_pub'),'C_SECRET_REPLY_R7',true,gen_random_uuid()));
do $$
declare v_denied boolean:=false; v_id uuid;
begin
  -- 같은 요청을 다시 보내도 답글이 하나만 생김
  v_id:=public.board_reply((select id from reply_ids where kind='c_pub'),'C 공개 답글',false,'00000000-0000-4000-8000-00000000cb01');
  assert v_id=(select id from reply_ids where kind='r_pub'),'재전송으로 답글 중복 생성';
  -- 보이지 않는 비밀 댓글에는 답글 불가
  begin perform public.board_reply((select id from reply_ids where kind='c_sec'),'침입 답글',false,gen_random_uuid()); exception when insufficient_privilege then v_denied:=true; end;
  assert v_denied,'보이지 않는 비밀 댓글에 답글 허용';
  -- 답글에 다시 답글 불가(한 단계만)
  v_denied:=false;
  begin perform public.board_reply((select id from reply_ids where kind='r_pub'),'답글의 답글',false,gen_random_uuid()); exception when invalid_parameter_value then v_denied:=true; end;
  assert v_denied,'답글에 답글 허용';
  -- 비밀 글의 댓글에는 접근 불가
  v_denied:=false;
  begin perform public.board_reply(gen_random_uuid(),'없는 댓글',false,gen_random_uuid()); exception when insufficient_privilege then v_denied:=true; end;
  assert v_denied,'없는 댓글에 답글 허용';
end;
$$;
reset role;

-- 한 트랜잭션 안에서는 작성 시각이 모두 같으므로, 정렬 검사를 위해 작성 순서대로 시각을 벌려 둔다
update public.board_comments set created_at=now()+interval '1 second' where id=(select id from reply_ids where kind='c_pub');
update public.board_comments set created_at=now()+interval '2 second' where id=(select id from reply_ids where kind='c_sec');
update public.board_comments set created_at=now()+interval '3 second' where id=(select id from reply_ids where kind='r_pub');
update public.board_comments set created_at=now()+interval '4 second' where id=(select id from reply_ids where kind='c_later');
update public.board_comments set created_at=now()+interval '5 second' where id=(select id from reply_ids where kind='r_sec');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca03',true);
set local role authenticated;
do $$
declare v_json jsonb; v_list jsonb;
begin
  -- 정렬: 답글은 원 댓글 바로 아래(그 사이에 쓴 다른 댓글보다 앞)
  v_json:=public.board_get((select id from reply_ids where kind='post'));
  select jsonb_agg(e->>'body' order by o) into v_list from jsonb_array_elements(v_json->'comments') with ordinality t(e,o);
  assert v_list=to_jsonb(array['B 공개 댓글','C 공개 답글','C_SECRET_REPLY_R7','C 나중 댓글']),'답글 정렬 오류: '||v_list::text;
  assert (v_json->'comments'->1->>'parent_id')::uuid=(select id from reply_ids where kind='c_pub'),'parent_id 누락';
  assert (v_json->'comments'->0->>'parent_id') is null,'댓글의 parent_id는 비어 있어야 함';
  assert (v_json->'post'->>'comment_count')::int=4,'C가 보는 댓글 수 오류';
end;
$$;
reset role;

-- B(원 댓글 작성자): C의 비밀 답글을 볼 수 있음
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca02',true);
set local role authenticated;
do $$
begin
  assert strpos(public.board_get((select id from reply_ids where kind='post'))::text,'C_SECRET_REPLY_R7')>0,'원 댓글 작성자가 비밀 답글을 못 봄';
  assert exists(select 1 from public.board_comments where id=(select id from reply_ids where kind='r_sec')),'원 댓글 작성자 RLS 조회 실패';
end;
$$;
reset role;

-- A(글 작성자): 비밀 댓글에 답글 → 자동으로 비밀 답글
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca01',true);
set local role authenticated;
insert into reply_ids values('r_on_sec',public.board_reply((select id from reply_ids where kind='c_sec'),'A_REPLY_ON_SECRET_R7',false,gen_random_uuid()));
do $$
begin
  assert (select is_secret from public.board_comments where id=(select id from reply_ids where kind='r_on_sec')),'비밀 댓글의 답글이 공개됨';
  assert strpos(public.board_get((select id from reply_ids where kind='post'))::text,'C_SECRET_REPLY_R7')>0,'글 작성자가 비밀 답글을 못 봄';
  assert (public.board_get((select id from reply_ids where kind='post'))->'post'->>'comment_count')::int=6,'글 작성자가 보는 댓글 수 오류';
end;
$$;
reset role;

-- D(관계없는 사람): 비밀 댓글·비밀 답글·비밀 댓글의 답글이 보이지 않고 수에도 안 들어감
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca04',true);
set local role authenticated;
do $$
declare v_json jsonb; v_cnt int; v_denied boolean:=false;
begin
  v_json:=public.board_get((select id from reply_ids where kind='post'));
  assert strpos(v_json::text,'C_SECRET_REPLY_R7')=0,'제3자에게 비밀 답글 유출';
  assert strpos(v_json::text,'B_SECRET_COMMENT_R7')=0,'제3자에게 비밀 댓글 유출';
  assert strpos(v_json::text,'A_REPLY_ON_SECRET_R7')=0,'제3자에게 비밀 댓글의 답글 유출';
  assert (v_json->'post'->>'comment_count')::int=3,'제3자 댓글 수에 비밀 항목 포함: '||(v_json->'post'->>'comment_count');
  select (e->>'comment_count')::int into v_cnt from jsonb_array_elements(public.board_list()->'posts') e where (e->>'id')::uuid=(select id from reply_ids where kind='post');
  assert v_cnt=3,'목록 댓글 수에 비밀 항목 포함';
  assert not exists(select 1 from public.board_comments where id in (select id from reply_ids where kind in ('r_sec','c_sec','r_on_sec'))),'RLS로 비밀 답글 유출';
  -- 비밀 글 댓글은 답글 대상도 될 수 없음(글을 못 봄)
  begin perform public.board_reply((select id from reply_ids where kind='r_sec'),'x',false,gen_random_uuid()); exception when insufficient_privilege then v_denied:=true; end;
  assert v_denied,'보이지 않는 답글을 원 댓글로 사용 허용';
  -- 남의 답글 삭제 불가
  v_denied:=false;
  begin perform public.board_delete_comment((select id from reply_ids where kind='r_pub')); exception when insufficient_privilege then v_denied:=true; end;
  assert v_denied,'남의 답글 삭제 허용';
end;
$$;
reset role;

-- 비밀 글: 글쓴이 댓글에 운영자가 답글 → 자동 비밀, 답변 완료 표시
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca01',true);
set local role authenticated;
insert into reply_ids values('sp_c',public.board_comment((select id from reply_ids where kind='secret_post'),'비밀 글 댓글',true,gen_random_uuid()));
reset role;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca05',true);
set local role authenticated;
insert into reply_ids values('sp_r',public.board_reply((select id from reply_ids where kind='sp_c'),'운영자 답글',false,gen_random_uuid()));
reset role;
do $$
begin
  assert (select is_secret from public.board_comments where id=(select id from reply_ids where kind='sp_r')),'비밀 글의 답글이 공개됨';
  assert (select status from public.board_posts where id=(select id from reply_ids where kind='secret_post'))='answered','운영자 답글 후 답변 완료가 아님';
end;
$$;

-- B가 원 댓글을 지우면 답글도 함께 지워짐
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-00000000ca02',true);
set local role authenticated;
select public.board_delete_comment((select id from reply_ids where kind='c_pub'));
reset role;
do $$
begin
  assert not exists(select 1 from public.board_comments where id in (select id from reply_ids where kind in ('r_pub','r_sec'))),'원 댓글 삭제 후 답글이 남음';
end;
$$;

select '답글 권한 검사 통과. 테스트 데이터는 저장하지 않았습니다.' as result;
rollback;
