-- 옛 게시판(board_…)이 지금 누구에게 열려 있는지 보기만 합니다. 아무것도 바꾸지 않으며 닫기 전과 뒤에 모두 쓸 수 있습니다.
-- 닫은 뒤에는 함수 가운데 board_meta, board_is_admin, board_comment_visible만 "로그인한 계정"이 true여야 하고, "로그인 없이"는 모두 false여야 합니다.
-- board_reply와 board_comment_visible은 board-replies.sql을 실행한 서버에만 나옵니다.
select '함수' as "종류", p.proname::text as "이름",
  has_function_privilege('anon', p.oid, 'execute') as "로그인 없이",
  has_function_privilege('authenticated', p.oid, 'execute') as "로그인한 계정",
  '' as "참고"
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'board\_%'
union all
select '표', c.relname::text,
  has_table_privilege('anon', c.oid, 'select, insert, update, delete'),
  has_table_privilege('authenticated', c.oid, 'select, insert, update, delete'),
  case when exists (select 1 from pg_policy o where o.polrelid = c.oid and o.polname = 'old board operator only') then '운영자만 읽음'
    when c.relname = 'board_admins' then '앱에서 읽을 수 없음' else '아직 안 닫음' end
from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'board\_%'
union all
select '개수', '옛 글 / 옛 댓글 / 운영자', null, null,
  (select count(*) from public.board_posts) || ' / ' || (select count(*) from public.board_comments) || ' / ' || (select count(*) from public.board_admins)
order by 1, 2;
