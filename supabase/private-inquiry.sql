-- 2026-12-26에 소유자가 실제 서버에서 실행했고 운영자 문의 권한 검사(tests/private-inquiry-access.sql)도 통과했습니다. 순서와 영향은 SERVER-SETUP.md "공개 글 닫기".
-- 공개 게시판을 서버에서도 막습니다. 사용자는 자기 기기에서 보낸 문의와 운영자 답변만 읽을 수 있습니다.
--  · 목록·읽기: 쓴 기기만. 예전 공개 글도 다른 사람은 읽을 수 없고, 다른 사용자가 단 답글과 그 수도 보내지 않습니다.
--  · 쓰기: 예전 앱이 공개로 보내도 비공개로 저장합니다.  · 이어 쓰기: 자기 문의에만.  · 신고: 볼 수 있는 남의 글이 없으므로 닫습니다.
-- 표와 이미 올라온 글·답글은 바꾸거나 지우지 않고, 운영자 함수도 그대로라 운영자 화면에는 모두 보입니다.
-- anon-board.sql을 먼저 실행한 프로젝트에서 실행하세요. 여러 번 실행해도 됩니다. 되돌리기: private-inquiry-undo.sql
-- 주의: 이 뒤에 anon-board.sql을 다시 실행하면 공개 게시판 규칙으로 돌아갑니다.
begin;

create or replace function public.anon_board_list(p_device text, p_offset integer, p_category text, p_mine boolean, p_search text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_dev text := public.anon_board_device(p_device, false);
  v_rows jsonb;
begin
  if p_offset is null or p_offset < 0 or p_offset > 100000 or p_category is null or p_category not in ('all', 'question', 'bug', 'etc')
    or p_mine is null or p_search is null or char_length(p_search) > 80 then
    raise exception 'invalid filter' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc, q.id desc), '[]'::jsonb) into v_rows from (
    select p.id, p.title, left(p.body, 110) as excerpt, p.category, p.color, p.is_private, p.status, p.created_at, p.nickname,
      coalesce(p.device_hash = v_dev, false) as is_mine,
      p.hidden_at is not null as is_hidden,
      (select count(*) from public.anon_board_replies r where r.post_id = p.id and r.hidden_at is null and (r.is_operator or r.device_hash = v_dev)
        and not exists (select 1 from public.anon_board_reports x where x.reply_id = r.id and x.device_hash = v_dev)) as reply_count
    from public.anon_board_posts p
    where p.device_hash = v_dev
      and not exists (select 1 from public.anon_board_reports x where x.post_id = p.id and x.device_hash = v_dev)
      and (p_category = 'all' or p.category = p_category)
      and (not p_mine or coalesce(p.device_hash = v_dev, false))
      and (p_search = '' or strpos(lower(p.title), lower(p_search)) > 0 or strpos(lower(p.body), lower(p_search)) > 0)
    order by p.created_at desc, p.id desc limit 21 offset p_offset
  ) q;
  return jsonb_build_object(
    'posts', (select coalesce(jsonb_agg(e.value order by e.ordinality), '[]'::jsonb) from jsonb_array_elements(v_rows) with ordinality e(value, ordinality) where e.ordinality <= 20),
    'has_more', jsonb_array_length(v_rows) > 20);
end;
$$;

create or replace function public.anon_board_get(p_device text, p_post_id uuid, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_dev text := public.anon_board_device(p_device, false);
  v_post public.anon_board_posts%rowtype;
  v_mine boolean;
  v_replies jsonb;
  v_count integer;
  v_offset integer;
begin
  if p_offset is null or p_offset < 0 or p_offset > 100000 then raise exception 'invalid offset' using errcode = '22023'; end if;
  -- 쓴 기기만 읽는다. 없는 글과 남의 글은 같은 오류로 알린다
  select * into v_post from public.anon_board_posts p where p.id = p_post_id
    and p.device_hash = v_dev
    and not exists (select 1 from public.anon_board_reports x where x.post_id = p.id and x.device_hash = v_dev);
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  v_mine := coalesce(v_post.device_hash = v_dev, false);
  select count(*) into v_count from public.anon_board_replies r where r.post_id = p_post_id
    and (r.is_operator or r.device_hash = v_dev)
    and (r.hidden_at is null or coalesce(r.device_hash = v_dev, false))
    and not exists (select 1 from public.anon_board_reports x where x.reply_id = r.id and x.device_hash = v_dev);
  v_offset := least(p_offset, greatest(0, (v_count - 1) / 50) * 50);
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at, q.id), '[]'::jsonb) into v_replies from (
    select r.id, r.body, r.created_at, r.nickname, r.is_operator,
      coalesce(r.device_hash = v_dev, false) as is_mine,
      r.hidden_at is not null as is_hidden
    from public.anon_board_replies r where r.post_id = p_post_id
      and (r.is_operator or r.device_hash = v_dev)
      and (r.hidden_at is null or coalesce(r.device_hash = v_dev, false))
      and not exists (select 1 from public.anon_board_reports x where x.reply_id = r.id and x.device_hash = v_dev)
    order by r.created_at, r.id limit 50 offset v_offset
  ) q;
  return jsonb_build_object(
    'post', jsonb_build_object(
      'id', v_post.id, 'title', v_post.title, 'body', v_post.body, 'excerpt', left(v_post.body, 110),
      'category', v_post.category, 'color', v_post.color, 'is_private', v_post.is_private, 'context', v_post.context,
      'status', v_post.status, 'created_at', v_post.created_at, 'nickname', v_post.nickname,
      'is_mine', v_mine, 'is_hidden', v_post.hidden_at is not null, 'reply_count', v_count),
    'replies', v_replies, 'replies_more', v_offset + 50 < v_count, 'replies_offset', v_offset);
end;
$$;

create or replace function public.anon_board_create(p_device text, p_request_id uuid, p_nickname text, p_category text, p_color text, p_title text, p_body text, p_private boolean, p_context text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_dev text := public.anon_board_device(p_device, true);
  v_nick text := btrim(p_nickname);
  v_title text := btrim(p_title);
  v_body text := btrim(p_body, E' \n\r\t');
  v_old public.anon_board_posts%rowtype;
  v_id uuid;
begin
  if p_request_id is null or p_private is null or v_title is null or v_body is null or p_category is null or p_color is null then
    raise exception 'invalid input' using errcode = '22023';
  end if;
  if not public.anon_board_nickname_ok(v_nick) then raise exception 'bad_nickname' using errcode = '22023'; end if;
  perform public.anon_board_lock();
  select * into v_old from public.anon_board_posts p where p.device_hash = v_dev and p.request_id = p_request_id;
  if found then
    if v_old.title = v_title and v_old.body = v_body and v_old.category = p_category then return v_old.id; end if;
    raise exception 'request already used' using errcode = '22023';
  end if;
  perform public.anon_board_count('post', v_dev);
  -- 예전 앱이 공개(p_private = false)로 보내도 비공개로 저장한다
  insert into public.anon_board_posts(device_hash, request_id, nickname, category, color, title, body, is_private, context)
    values (v_dev, p_request_id, v_nick, p_category, p_color, v_title, v_body, true, p_context)
    returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.anon_board_reply(p_device text, p_request_id uuid, p_post_id uuid, p_nickname text, p_body text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_dev text := public.anon_board_device(p_device, true);
  v_nick text := btrim(p_nickname);
  v_body text := btrim(p_body, E' \n\r\t');
  v_old public.anon_board_replies%rowtype;
  v_id uuid;
begin
  if p_request_id is null or v_body is null then raise exception 'invalid input' using errcode = '22023'; end if;
  if not public.anon_board_nickname_ok(v_nick) then raise exception 'bad_nickname' using errcode = '22023'; end if;
  perform public.anon_board_lock();
  -- 자기 문의에만 이어 쓸 수 있고, 운영자가 가린 글에는 쓸 수 없다
  if not exists (select 1 from public.anon_board_posts p where p.id = p_post_id and p.hidden_at is null and p.device_hash = v_dev) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  select * into v_old from public.anon_board_replies r where r.device_hash = v_dev and r.request_id = p_request_id;
  if found then
    if v_old.post_id = p_post_id and v_old.body = v_body then return v_old.id; end if;
    raise exception 'request already used' using errcode = '22023';
  end if;
  perform public.anon_board_count('reply', v_dev);
  insert into public.anon_board_replies(post_id, device_hash, request_id, nickname, body)
    values (p_post_id, v_dev, p_request_id, v_nick, v_body) returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.anon_board_report(text, text, uuid) from anon;

commit;

notify pgrst, 'reload schema';
select '운영자 문의로 바꾸기 완료' as "결과";
