-- 예전 자료를 지우기 전과 지운 뒤에 개수만 세어 봅니다. 아무것도 바꾸지 않습니다. 순서는 SERVER-SETUP.md "예전 자료 지우기".
-- 닉네임, 아이디, 이메일, 글 내용은 보여 주지 않습니다.
-- 삭제 전: "1 지울 것"이 2026-12-26에 센 개수와 같거나 적어야 합니다. 삭제 뒤: "1 지울 것"은 모두 0이고 "2 남길 것"은 삭제 전과 같아야 합니다.
do $$
declare v bigint;
begin
  -- 로그인 기록 표는 Supabase가 관리한다. 읽을 수 없어도 나머지는 보이게 한다
  select count(*) into v from auth.audit_log_entries;
  perform set_config('cq.audit', v::text, true);
exception when others then
  perform set_config('cq.audit', '확인 못 함', true);
end $$;

select x.g as "종류", x.n as "이름", x.v as "개수", x.memo as "2026-12-26에 센 개수"
from (
  select '1 지울 것' as g, 1 as o, '운영자가 아닌 계정' as n, (select count(*) from auth.users u where not exists (select 1 from public.board_admins a where a.user_id = u.id))::text as v, '10' as memo
  union all select '1 지울 것', 2, 'profiles (프로필)', (select count(*) from public.profiles)::text, '12'
  union all select '1 지울 것', 3, 'progress (학습 기록)', (select count(*) from public.progress)::text, '12'
  union all select '1 지울 것', 4, 'board_posts (2026년 11월 게시판 글)', (select count(*) from public.board_posts)::text, '3'
  union all select '1 지울 것', 5, 'board_comments (그 게시판 댓글)', (select count(*) from public.board_comments)::text, '7'
  union all select '1 지울 것', 6, 'direct_messages (1:1 메시지)', (select count(*) from public.direct_messages)::text, '2'
  union all select '1 지울 것', 7, 'dm_read_cursors (메시지 읽음)', (select count(*) from public.dm_read_cursors)::text, '17'
  union all select '1 지울 것', 8, 'dm_push_subscriptions (알림 기기)', (select count(*) from public.dm_push_subscriptions)::text, '6'
  union all select '1 지울 것', 9, 'dm_push_sent (알림 보낸 표시)', (select count(*) from public.dm_push_sent)::text, '2'
  union all select '2 남길 것', 1, '운영자 계정', (select count(*) from auth.users u join public.board_admins a on a.user_id = u.id)::text, '2'
  union all select '2 남길 것', 2, 'board_admins (운영자 명단)', (select count(*) from public.board_admins)::text, '2'
  union all select '2 남길 것', 3, '운영자 로그인 방법', (select count(*) from auth.identities i join public.board_admins a on a.user_id = i.user_id)::text, ''
  union all select '2 남길 것', 4, 'notices (공지)', (select count(*) from public.notices)::text, '1'
  union all select '2 남길 것', 5, 'anon_board_posts (문의)', (select count(*) from public.anon_board_posts)::text, '1'
  union all select '2 남길 것', 6, 'anon_board_replies (답변)', (select count(*) from public.anon_board_replies)::text, ''
  union all select '2 남길 것', 7, 'anon_board_events (전송 기록)', (select count(*) from public.anon_board_events)::text, '3'
  union all select '2 남길 것', 8, 'anon_board_reports (신고)', (select count(*) from public.anon_board_reports)::text, ''
  union all select '2 남길 것', 9, 'anon_board_blocks (차단)', (select count(*) from public.anon_board_blocks)::text, ''
  union all select '3 참고', 1, '문의 가운데 예전 공개 글', (select count(*) from public.anon_board_posts where not is_private)::text, ''
  union all select '3 참고', 2, 'Supabase 로그인 기록(지우지 않음)', coalesce(nullif(current_setting('cq.audit', true), ''), '확인 못 함'), ''
) x
order by x.g, x.o;
