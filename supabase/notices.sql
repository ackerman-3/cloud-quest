-- 공지사항. board.sql을 실행한 프로젝트의 SQL Editor에서 이 파일 전체를 한 번 실행하세요(다시 실행해도 됩니다).
-- 누구나(로그인 전에도) 읽을 수 있고, 등록·수정·삭제는 관리자(board_admins)만 가능합니다.
begin;

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  request_id uuid not null unique,
  title text not null check (char_length(btrim(title)) between 1 and 80 and title !~ '[[:cntrl:]]'),
  body text not null check (char_length(btrim(body, E' \n\r\t')) between 1 and 3000 and regexp_replace(body, E'[\n\r\t]', '', 'g') !~ '[[:cntrl:]]'),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index if not exists notices_order on public.notices(pinned desc, created_at desc, id desc);

-- 테이블은 직접 읽거나 쓸 수 없고 아래 함수로만 다룬다(작성자 정보는 내보내지 않음)
alter table public.notices enable row level security;
revoke all on public.notices from public, anon, authenticated;

create or replace function public.notice_list()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'is_admin', public.board_is_admin(),
    'notices', coalesce((
      select jsonb_agg(to_jsonb(q) order by q.pinned desc, q.created_at desc, q.id desc) from (
        select n.id, n.title, n.body, n.pinned, n.created_at, n.updated_at from public.notices n
        order by n.pinned desc, n.created_at desc, n.id desc limit 50
      ) q), '[]'::jsonb))
$$;

-- p_id가 없으면 새 공지, 있으면 수정. 같은 p_request_id로 다시 보내면 한 번만 등록된다
create or replace function public.notice_save(p_id uuid, p_title text, p_body text, p_pinned boolean, p_request_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_id is null then
    insert into public.notices(author_id, request_id, title, body, pinned)
    values (auth.uid(), p_request_id, btrim(p_title), btrim(p_body, E' \n\r\t'), coalesce(p_pinned, false))
    on conflict (request_id) do nothing returning id into v_id;
    if v_id is null then select id into v_id from public.notices where request_id = p_request_id; end if;
  else
    update public.notices set title = btrim(p_title), body = btrim(p_body, E' \n\r\t'), pinned = coalesce(p_pinned, false), updated_at = now()
    where id = p_id returning id into v_id;
    if v_id is null then raise exception 'notice not found' using errcode = 'P0002'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.notice_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  delete from public.notices where id = p_id;
end;
$$;

revoke all on function public.notice_list(), public.notice_save(uuid, text, text, boolean, uuid), public.notice_delete(uuid) from public, anon, authenticated;
grant execute on function public.notice_list() to anon, authenticated;
grant execute on function public.notice_save(uuid, text, text, boolean, uuid), public.notice_delete(uuid) to authenticated;

commit;

-- 관리자 지정: 앱 로그인 아이디 sooo
do $$
declare
  v_id uuid;
begin
  select id into v_id from public.profiles where username = 'sooo';
  if v_id is null then
    raise exception '공지사항은 준비됐지만 로그인 아이디 sooo를 찾지 못했습니다. 앱에서 그 아이디로 가입했는지 확인해 주세요.';
  end if;
  insert into public.board_admins(user_id) values (v_id) on conflict do nothing;
end;
$$;

notify pgrst, 'reload schema';
select p.username as "관리자 아이디" from public.board_admins a join public.profiles p on p.id = a.user_id order by 1;
