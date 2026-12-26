-- device-block.sql을 되돌립니다. 차단이 모두 멈추고, 차단했던 기기도 다시 문의를 보낼 수 있습니다.
-- 트리거 2개와 함수 5개만 없앱니다. 문의, 답변, 다른 함수는 그대로입니다.
-- 차단 목록 표(anon_board_blocks)는 남겨 둡니다. device-block.sql을 다시 실행하면 예전 차단이 다시 적용됩니다.
begin;
drop trigger if exists anon_board_posts_block on public.anon_board_posts;
drop trigger if exists anon_board_replies_block on public.anon_board_replies;
drop function if exists public.anon_board_block_check(), public.anon_board_admin_block_of(uuid), public.anon_board_admin_block(uuid), public.anon_board_admin_unblock(uuid), public.anon_board_admin_blocks(integer);
commit;

notify pgrst, 'reload schema';
select '문의 차단 되돌리기 완료' as "결과";
