-- 2026-12-26에 실제 서버에서 실행했습니다. 다시 실행하는 순서와 확인 창은 SERVER-SETUP.md "문의 차단".
-- 운영자가 문의를 보낸 기기를 차단하고 푸는 기능입니다.
--  · 차단된 기기는 새 문의와 이어 쓰기를 보낼 수 없습니다. 보낸 문의, 받은 답변, 공지는 그대로 보고 자기 글을 지울 수도 있습니다.
--  · 차단과 풀기는 운영자만 할 수 있습니다. 기기 값(해시)은 어떤 응답에도 넣지 않습니다.
-- 새 표 1개, 새 함수 5개, 새 트리거 2개만 만듭니다. 이미 있는 글, 표, 함수는 바꾸거나 지우지 않습니다.
-- 그래서 private-inquiry.sql과 old-board-close.sql의 효과가 그대로 남습니다. anon-board.sql을 다시 실행하지 마세요(공개 게시판으로 돌아갑니다).
-- 여러 번 실행해도 됩니다. 되돌리기: device-block-undo.sql
begin;

do $$
begin
  if to_regprocedure('public.board_is_admin()') is null or to_regclass('public.anon_board_replies') is null or to_regprocedure('public.anon_board_lock()') is null then
    raise exception '운영자 문의에 쓰는 표나 함수가 없습니다. 프로젝트가 맞는지 확인해 주세요.';
  end if;
end;
$$;

-- 차단한 기기. 문의를 지워도 차단은 남도록 글과 이어 두지 않는다
create table if not exists public.anon_board_blocks (
  id uuid primary key default gen_random_uuid(),
  device_hash text not null unique check (device_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);
alter table public.anon_board_blocks enable row level security;
revoke all on public.anon_board_blocks from public, anon, authenticated;

-- 새 문의와 이어 쓰기를 저장하기 직전에 확인한다. 운영자 답변은 device_hash가 없어 걸리지 않는다
create or replace function public.anon_board_block_check()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.anon_board_blocks b where b.device_hash = new.device_hash) then
    raise exception 'blocked' using errcode = 'PT403';
  end if;
  return new;
end;
$$;
create or replace trigger anon_board_posts_block before insert on public.anon_board_posts
  for each row execute function public.anon_board_block_check();
create or replace trigger anon_board_replies_block before insert on public.anon_board_replies
  for each row execute function public.anon_board_block_check();

-- 이 문의를 보낸 기기가 차단됐으면 차단 번호, 아니면 null
create or replace function public.anon_board_admin_block_of(p_post_id uuid)
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return (select b.id from public.anon_board_posts p join public.anon_board_blocks b on b.device_hash = p.device_hash where p.id = p_post_id);
end;
$$;

-- 문의를 보낸 기기를 차단한다. 이미 차단했으면 그 번호를 돌려준다
create or replace function public.anon_board_admin_block(p_post_id uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v_hash text;
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  perform public.anon_board_lock();
  select p.device_hash into v_hash from public.anon_board_posts p where p.id = p_post_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  insert into public.anon_board_blocks(device_hash) values (v_hash) on conflict (device_hash) do nothing;
  return (select b.id from public.anon_board_blocks b where b.device_hash = v_hash);
end;
$$;

-- 차단을 푼다. 차단 기록만 지우고, 이미 풀렸으면 아무 일도 하지 않는다
create or replace function public.anon_board_admin_unblock(p_block_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  perform public.anon_board_lock();
  delete from public.anon_board_blocks where id = p_block_id;
end;
$$;

-- 차단 목록. 기기 값 대신 그 기기에서 온 문의 수와 가장 최근 문의를 알려 준다
create or replace function public.anon_board_admin_blocks(p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_rows jsonb;
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_offset is null or p_offset < 0 or p_offset > 100000 then raise exception 'invalid offset' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc, q.id desc), '[]'::jsonb) into v_rows from (
    select b.id, b.created_at,
      (select count(*) from public.anon_board_posts p where p.device_hash = b.device_hash) as post_count,
      l.id as post_id, l.title as post_title
    from public.anon_board_blocks b
    left join lateral (select p.id, p.title from public.anon_board_posts p where p.device_hash = b.device_hash order by p.created_at desc, p.id desc limit 1) l on true
    order by b.created_at desc, b.id desc limit 21 offset p_offset
  ) q;
  return jsonb_build_object(
    'blocks', (select coalesce(jsonb_agg(e.value order by e.ordinality), '[]'::jsonb) from jsonb_array_elements(v_rows) with ordinality e(value, ordinality) where e.ordinality <= 20),
    'has_more', jsonb_array_length(v_rows) > 20);
end;
$$;

revoke all on function public.anon_board_block_check(), public.anon_board_admin_block_of(uuid), public.anon_board_admin_block(uuid), public.anon_board_admin_unblock(uuid), public.anon_board_admin_blocks(integer) from public, anon, authenticated;
grant execute on function public.anon_board_admin_block_of(uuid), public.anon_board_admin_block(uuid), public.anon_board_admin_unblock(uuid), public.anon_board_admin_blocks(integer) to authenticated;

commit;

notify pgrst, 'reload schema';
select '문의 차단 준비 완료' as "결과";
