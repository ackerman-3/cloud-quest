-- old-board-close.sql 되돌리기(초안). 더한 읽기 조건을 빼고 함수 8개를 로그인한 계정에게 다시 엽니다(board.sql, board-replies.sql의 원래 권한).
-- 실행하면 예전 계정으로 옛 공개 글을 다시 읽고 쓸 수 있습니다. 글은 지우거나 바꾸지 않습니다. private-inquiry.sql과는 상관없습니다.
begin;

drop policy if exists "old board operator only" on public.board_posts;
drop policy if exists "old board operator only" on public.board_comments;

grant execute on function
  public.board_list(integer, text, boolean, text),
  public.board_get(uuid, integer),
  public.board_create(text, text, text, text, boolean, uuid),
  public.board_comment(uuid, text, boolean, uuid),
  public.board_delete_post(uuid),
  public.board_delete_comment(uuid),
  public.board_status(uuid, text)
to authenticated;
do $$
begin
  if to_regprocedure('public.board_reply(uuid, text, boolean, uuid)') is not null then
    grant execute on function public.board_reply(uuid, text, boolean, uuid) to authenticated;
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';
select '옛 게시판을 로그인한 계정에게 다시 엶' as "결과";
