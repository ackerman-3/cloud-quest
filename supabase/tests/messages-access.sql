-- messages.sql 적용 후 SQL Editor에서 실행. 테스트 데이터는 마지막에 되돌립니다.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000dc01', 'dm-a@example.invalid'),
  ('00000000-0000-4000-8000-00000000dc02', 'dm-b@example.invalid'),
  ('00000000-0000-4000-8000-00000000dc03', 'dm-c@example.invalid');
insert into public.profiles (id, username, nickname) values
  ('00000000-0000-4000-8000-00000000dc01', 'dm_test_a', '쪽지 A'),
  ('00000000-0000-4000-8000-00000000dc02', 'dm_test_b', '쪽지 B'),
  ('00000000-0000-4000-8000-00000000dc03', 'dm_test_c', '쪽지 C');

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000dc01', true);
set local role authenticated;
select public.dm_send('00000000-0000-4000-8000-00000000dd01', '00000000-0000-4000-8000-00000000dc02', '안녕하세요');
select public.dm_send('00000000-0000-4000-8000-00000000dd01', '00000000-0000-4000-8000-00000000dc02', '재시도');
do $$
begin
  assert (select count(*) from public.dm_thread('00000000-0000-4000-8000-00000000dc02')) = 1, '재시도 시 중복 쪽지 생성';
  assert (select i.body from public.dm_inbox() i) = '안녕하세요', '보낸 쪽지함 조회 실패';
  assert not has_column_privilege(current_user, 'public.direct_messages', 'sender_id', 'insert'), '보낸 사람 위조 허용';
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000dc02', true);
set local role authenticated;
do $$
begin
  assert (select m.body from public.dm_thread('00000000-0000-4000-8000-00000000dc01') m) = '안녕하세요', '받은 쪽지 조회 실패';
  perform public.dm_send('00000000-0000-4000-8000-00000000dd02', '00000000-0000-4000-8000-00000000dc01', '답장입니다');
  assert (select count(*) from public.dm_thread('00000000-0000-4000-8000-00000000dc01')) = 2, '양방향 대화 조회 실패';
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000dc03', true);
set local role authenticated;
do $$
begin
  assert not exists (select 1 from public.direct_messages), '제3자가 테이블에서 남의 쪽지를 읽음';
  assert not exists (select 1 from public.dm_inbox()), '제3자 쪽지함에 남의 쪽지 노출';
  assert not exists (select 1 from public.dm_thread('00000000-0000-4000-8000-00000000dc01')), '제3자 대화 조회에 남의 쪽지 노출';
  assert not has_function_privilege('anon', 'public.dm_inbox()', 'execute'), '익명 쪽지함 접근 허용';
end;
$$;
reset role;
rollback;
