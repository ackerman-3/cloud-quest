-- 2026-12-26에 소유자가 실제 서버에서 실행했고 옛 게시판 닫기 권한 검사(tests/old-board-close-access.sql)도 통과했습니다. 순서와 영향은 SERVER-SETUP.md "공개 글 닫기".
-- 2026년 11월의 옛 게시판(board_…)을 일반 계정에게 닫습니다. 지금 앱은 이 게시판을 쓰지 않지만, 예전 계정으로 로그인해 서버를 직접 부르면 읽고 쓸 수 있습니다.
--  · 표(글, 댓글): 운영자만 읽을 수 있다는 조건을 하나 더 겁니다.
--  · 함수: 목록, 읽기, 쓰기, 댓글, 답글, 삭제, 상태 바꾸기 8개를 앱 계정이 부를 수 없게 합니다(운영자 계정도 함수로는 부를 수 없지만 부르는 화면이 없습니다).
--  · 그대로 두는 것: board_meta(운영자 페이지 로그인), board_is_admin(운영자 확인), board_comment_visible(댓글 읽기 조건). 글을 읽어 주는 함수가 아닙니다.
-- 글, 댓글, 표, 함수, 계정은 지우지 않습니다. 여러 번 실행해도 됩니다. 되돌리기: old-board-close-undo.sql
-- 주의: 이 뒤에 board.sql이나 board-replies.sql을 다시 실행하면 함수가 다시 열립니다. 그때는 이 파일도 다시 실행하세요.
begin;

-- restrictive: 원래 있던 읽기 조건에 더해 이 조건도 맞아야 한다. 원래 조건은 건드리지 않으므로 되돌릴 때 이것만 빼면 된다
drop policy if exists "old board operator only" on public.board_posts;
create policy "old board operator only" on public.board_posts as restrictive for select to authenticated
  using ((select public.board_is_admin()));
drop policy if exists "old board operator only" on public.board_comments;
create policy "old board operator only" on public.board_comments as restrictive for select to authenticated
  using ((select public.board_is_admin()));

revoke execute on function
  public.board_list(integer, text, boolean, text),
  public.board_get(uuid, integer),
  public.board_create(text, text, text, text, boolean, uuid),
  public.board_comment(uuid, text, boolean, uuid),
  public.board_delete_post(uuid),
  public.board_delete_comment(uuid),
  public.board_status(uuid, text)
from public, anon, authenticated;
-- 답글 함수는 board-replies.sql을 실행한 서버에만 있다
do $$
begin
  if to_regprocedure('public.board_reply(uuid, text, boolean, uuid)') is not null then
    revoke execute on function public.board_reply(uuid, text, boolean, uuid) from public, anon, authenticated;
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';
select '옛 게시판 닫기 완료' as "결과";
