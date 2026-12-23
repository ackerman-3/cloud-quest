-- 익명 게시판(2026-12-23). board.sql과 notices.sql을 이미 실행한 프로젝트의 SQL Editor에서 이 파일 전체를 실행하세요.
-- 여러 번 실행해도 됩니다. 새 표 4개와 새 함수(anon_board_…)만 만들고, 예전 표·함수·계정·기록은 읽지도 바꾸지도 않습니다.
-- (예외: 운영자인지 확인하려고 기존 함수 board_is_admin()을 부르기만 합니다)
--
-- 규칙
--  · 공개 글: 누구나 읽고 답글을 단다.  비공개 글: 쓴 기기와 운영자만 읽고 답글을 단다.
--  · 로그인 대신 기기가 만든 비밀 값(64자리)으로 본인을 확인한다. 서버에는 sha256 해시만 저장하고, 어떤 응답에도 넣지 않는다.
--  · 표는 직접 읽거나 쓸 수 없고 아래 함수로만 다룬다. 운영자 함수는 부를 때마다 board_is_admin()을 확인한다.
--  · 기기 값은 새로 만들 수 있어서 기기별 횟수 제한은 우회된다. 그래서 전체 횟수 제한을 함께 둔다.
begin;

do $$
begin
  if to_regprocedure('public.board_is_admin()') is null then
    raise exception 'board_is_admin() 함수가 없습니다. supabase/board.sql을 먼저 실행해 주세요.';
  end if;
end;
$$;

-- ── 표 ──
create table if not exists public.anon_board_posts (
  id uuid primary key default gen_random_uuid(),
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  request_id uuid not null,
  nickname text not null check (char_length(nickname) between 2 and 12),
  title text not null check (char_length(btrim(title)) between 1 and 80 and title !~ '[[:cntrl:]]'),
  body text not null check (char_length(btrim(body, E' \n\r\t')) between 1 and 3000 and regexp_replace(body, E'[\n\r\t]', '', 'g') !~ '[[:cntrl:]]'),
  category text not null check (category in ('question', 'bug', 'etc')),
  color text not null check (color in ('lemon', 'rose', 'lilac', 'mint', 'sky', 'peach')),
  is_private boolean not null,
  -- 해설에서 연 문제 문의에 자동으로 붙는 "프로젝트 이름 · n번 문제"
  context text check (char_length(context) between 1 and 120 and context !~ '[[:cntrl:]]'),
  status text not null default 'open' check (status in ('open', 'answered')),
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  unique (device_hash, request_id)
);
create table if not exists public.anon_board_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.anon_board_posts(id) on delete cascade,
  is_operator boolean not null default false,
  -- 익명 답글은 device_hash, 운영자 답글은 operator_id로 쓴 사람을 안다
  device_hash text check (device_hash ~ '^[0-9a-f]{64}$'),
  operator_id uuid references auth.users(id) on delete set null,
  request_id uuid not null,
  nickname text check (char_length(nickname) between 2 and 12),
  body text not null check (char_length(btrim(body, E' \n\r\t')) between 1 and 1500 and regexp_replace(body, E'[\n\r\t]', '', 'g') !~ '[[:cntrl:]]'),
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  check ((is_operator and device_hash is null and nickname is null) or (not is_operator and device_hash is not null and nickname is not null and operator_id is null)),
  unique (device_hash, request_id),
  unique (operator_id, request_id)
);
create table if not exists public.anon_board_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.anon_board_posts(id) on delete cascade,
  reply_id uuid references public.anon_board_replies(id) on delete cascade,
  device_hash text not null check (device_hash ~ '^[0-9a-f]{64}$'),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check ((post_id is null) <> (reply_id is null)),
  -- 같은 기기가 같은 글을 여러 번 신고해도 한 번
  unique (post_id, device_hash),
  unique (reply_id, device_hash)
);
-- 횟수 제한용 기록(글을 지워도 횟수는 남는다). 2일이 지나면 지운다
create table if not exists public.anon_board_events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('post', 'reply', 'report')),
  device_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists anon_board_posts_order on public.anon_board_posts(created_at desc, id desc);
create index if not exists anon_board_replies_order on public.anon_board_replies(post_id, created_at, id);
create index if not exists anon_board_events_order on public.anon_board_events(created_at);

alter table public.anon_board_posts enable row level security;
alter table public.anon_board_replies enable row level security;
alter table public.anon_board_reports enable row level security;
alter table public.anon_board_events enable row level security;
revoke all on public.anon_board_posts, public.anon_board_replies, public.anon_board_reports, public.anon_board_events from public, anon, authenticated;
-- Supabase는 새 표의 번호표(시퀀스)도 기본으로 열어 두므로 함께 막는다
revoke all on sequence public.anon_board_events_id_seq from public, anon, authenticated;

-- ── 안에서만 쓰는 함수(밖에서는 부를 수 없음) ──
-- 기기 비밀 값 → 해시. 비어 있으면 null(아직 글을 쓴 적 없는 기기)
create or replace function public.anon_board_device(p_device text, p_required boolean)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(p_device, '') = '' and not p_required then return null; end if;
  if p_device is null or p_device !~ '^[0-9a-f]{64}$' then raise exception 'invalid device' using errcode = '22023'; end if;
  return encode(sha256(convert_to(p_device, 'UTF8')), 'hex');
end;
$$;

-- 쓸 수 있는 닉네임인지. src/data/nicknames.ts와 같은 규칙이어야 한다(scripts/test-board.ts가 비교)
-- 2~12자, 완성된 한글·영문·숫자, 낱말 사이 한 칸. 운영자로 오해할 말은 띄어쓰기·대소문자를 바꿔도 막는다
create or replace function public.anon_board_nickname_ok(p_nickname text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    char_length(p_nickname) between 2 and 12
    and p_nickname ~ '^[가-힣A-Za-z0-9]+( [가-힣A-Za-z0-9]+)*$'
    and lower(replace(p_nickname, ' ', '')) !~ '운영자|운영진|운영팀|관리자|관리진|관리팀|공식|어드민|스택토리|admin|operator|official|stacktory'
  , false)
$$;

-- 쓰기를 한 줄로 세운다. 동시에 들어온 요청이 횟수 제한과 중복 확인을 함께 빠져나가지 못하게 한다
create or replace function public.anon_board_lock()
returns void language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(7210251223)
$$;

-- 횟수 제한 확인 후 이번 요청을 센다. 숫자를 바꾸려면 여기만 고치면 된다
create or replace function public.anon_board_count(p_kind text, p_hash text)
returns void language plpgsql volatile set search_path = '' as $$
declare
  v_dev_10m integer;
  v_dev_day integer;
  v_all_hour integer;
  v_all_day integer;
  v_max integer[];
begin
  -- 기기 10분 / 기기 하루 / 전체 1시간 / 전체 하루
  v_max := case p_kind
    when 'post' then array[3, 10, 60, 300]
    when 'reply' then array[10, 50, 200, 1000]
    when 'report' then array[10, 30, 200, 1000]
  end;
  if v_max is null then raise exception 'invalid kind' using errcode = '22023'; end if;
  delete from public.anon_board_events where created_at < now() - interval '2 days';
  select
    count(*) filter (where e.device_hash = p_hash and e.created_at > now() - interval '10 minutes'),
    count(*) filter (where e.device_hash = p_hash),
    count(*) filter (where e.created_at > now() - interval '1 hour'),
    count(*)
  into v_dev_10m, v_dev_day, v_all_hour, v_all_day
  from public.anon_board_events e where e.kind = p_kind and e.created_at > now() - interval '1 day';
  if v_dev_10m >= v_max[1] or v_dev_day >= v_max[2] then raise exception 'rate_device' using errcode = 'PT429'; end if;
  if v_all_hour >= v_max[3] or v_all_day >= v_max[4] then raise exception 'rate_all' using errcode = 'PT429'; end if;
  insert into public.anon_board_events(kind, device_hash) values (p_kind, p_hash);
end;
$$;

-- ── 이용자 함수(로그인 없음) ──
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
      (select count(*) from public.anon_board_replies r where r.post_id = p.id and r.hidden_at is null
        and not exists (select 1 from public.anon_board_reports x where x.reply_id = r.id and x.device_hash = v_dev)) as reply_count
    from public.anon_board_posts p
    where (coalesce(p.device_hash = v_dev, false) or (not p.is_private and p.hidden_at is null))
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
  -- 없는 글과 볼 수 없는 글을 같은 오류로 알려, 비공개 글이 있는지도 드러나지 않게 한다
  select * into v_post from public.anon_board_posts p where p.id = p_post_id
    and (coalesce(p.device_hash = v_dev, false) or (not p.is_private and p.hidden_at is null))
    and not exists (select 1 from public.anon_board_reports x where x.post_id = p.id and x.device_hash = v_dev);
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  v_mine := coalesce(v_post.device_hash = v_dev, false);
  select count(*) into v_count from public.anon_board_replies r where r.post_id = p_post_id
    and (r.hidden_at is null or coalesce(r.device_hash = v_dev, false))
    and not exists (select 1 from public.anon_board_reports x where x.reply_id = r.id and x.device_hash = v_dev);
  v_offset := least(p_offset, greatest(0, (v_count - 1) / 50) * 50);
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at, q.id), '[]'::jsonb) into v_replies from (
    select r.id, r.body, r.created_at, r.nickname, r.is_operator,
      coalesce(r.device_hash = v_dev, false) as is_mine,
      r.hidden_at is not null as is_hidden
    from public.anon_board_replies r where r.post_id = p_post_id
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

-- 같은 p_request_id로 다시 보내면 한 번만 등록된다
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
    if v_old.title = v_title and v_old.body = v_body and v_old.category = p_category and v_old.is_private = p_private then return v_old.id; end if;
    raise exception 'request already used' using errcode = '22023';
  end if;
  perform public.anon_board_count('post', v_dev);
  insert into public.anon_board_posts(device_hash, request_id, nickname, category, color, title, body, is_private, context)
    values (v_dev, p_request_id, v_nick, p_category, p_color, v_title, v_body, p_private, p_context)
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
  -- 비공개 글에는 쓴 기기만, 운영자가 가린 글에는 아무도 답글을 달 수 없다
  if not exists (select 1 from public.anon_board_posts p where p.id = p_post_id and p.hidden_at is null and (not p.is_private or p.device_hash = v_dev)) then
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

-- 자기 글(p_kind = 'post')·답글('reply') 삭제. 글을 지우면 답글도 함께 지워진다
create or replace function public.anon_board_delete(p_device text, p_kind text, p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_dev text := public.anon_board_device(p_device, true);
begin
  if p_kind = 'post' then delete from public.anon_board_posts where id = p_id and device_hash = v_dev;
  elsif p_kind = 'reply' then delete from public.anon_board_replies where id = p_id and device_hash = v_dev;
  else raise exception 'invalid kind' using errcode = '22023';
  end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

-- 신고. 공개 글과 그 답글만, 자기 글·운영자 답글은 제외. 신고한 기기에는 그 뒤로 보이지 않는다(자동 숨김은 하지 않음)
create or replace function public.anon_board_report(p_device text, p_kind text, p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_dev text := public.anon_board_device(p_device, true);
begin
  if p_kind is null or p_kind not in ('post', 'reply') then raise exception 'invalid kind' using errcode = '22023'; end if;
  perform public.anon_board_lock();
  if p_kind = 'post' then
    if not exists (select 1 from public.anon_board_posts p where p.id = p_id and not p.is_private and p.hidden_at is null and p.device_hash <> v_dev) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    if exists (select 1 from public.anon_board_reports x where x.post_id = p_id and x.device_hash = v_dev) then return; end if;
    perform public.anon_board_count('report', v_dev);
    insert into public.anon_board_reports(post_id, device_hash) values (p_id, v_dev);
  else
    if not exists (select 1 from public.anon_board_replies r join public.anon_board_posts p on p.id = r.post_id
      where r.id = p_id and not r.is_operator and r.hidden_at is null and r.device_hash <> v_dev and not p.is_private and p.hidden_at is null) then
      raise exception 'not found' using errcode = 'P0002';
    end if;
    if exists (select 1 from public.anon_board_reports x where x.reply_id = p_id and x.device_hash = v_dev) then return; end if;
    perform public.anon_board_count('report', v_dev);
    insert into public.anon_board_reports(reply_id, device_hash) values (p_id, v_dev);
  end if;
end;
$$;

-- ── 운영자 함수(로그인한 관리자만. 매번 board_is_admin() 확인) ──
create or replace function public.anon_board_admin_list(p_offset integer, p_filter text, p_search text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_rows jsonb;
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_offset is null or p_offset < 0 or p_offset > 100000 or p_filter is null or p_filter not in ('all', 'open', 'private', 'reported', 'hidden')
    or p_search is null or char_length(p_search) > 80 then
    raise exception 'invalid filter' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc, q.id desc), '[]'::jsonb) into v_rows from (
    select * from (
      select p.id, p.title, left(p.body, 110) as excerpt, p.category, p.color, p.is_private, p.status, p.created_at, p.nickname,
        p.hidden_at is not null as is_hidden,
        (select count(*) from public.anon_board_replies r where r.post_id = p.id) as reply_count,
        -- 아직 확인하지 않은 신고 수(글 + 그 글의 답글)
        (select count(*) from public.anon_board_reports x left join public.anon_board_replies r on r.id = x.reply_id
          where x.resolved_at is null and (x.post_id = p.id or r.post_id = p.id)) as report_count,
        exists (select 1 from public.anon_board_replies r where r.post_id = p.id and r.hidden_at is not null) as has_hidden_reply
      from public.anon_board_posts p
      where p_search = '' or strpos(lower(p.title), lower(p_search)) > 0 or strpos(lower(p.body), lower(p_search)) > 0
    ) a
    where p_filter = 'all' or (p_filter = 'open' and a.status = 'open') or (p_filter = 'private' and a.is_private)
      or (p_filter = 'reported' and a.report_count > 0) or (p_filter = 'hidden' and (a.is_hidden or a.has_hidden_reply))
    order by a.created_at desc, a.id desc limit 21 offset p_offset
  ) q;
  return jsonb_build_object(
    'posts', (select coalesce(jsonb_agg(e.value order by e.ordinality), '[]'::jsonb) from jsonb_array_elements(v_rows) with ordinality e(value, ordinality) where e.ordinality <= 20),
    'has_more', jsonb_array_length(v_rows) > 20);
end;
$$;

create or replace function public.anon_board_admin_get(p_post_id uuid, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_post public.anon_board_posts%rowtype;
  v_replies jsonb;
  v_count integer;
  v_offset integer;
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_offset is null or p_offset < 0 or p_offset > 100000 then raise exception 'invalid offset' using errcode = '22023'; end if;
  select * into v_post from public.anon_board_posts p where p.id = p_post_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  select count(*) into v_count from public.anon_board_replies r where r.post_id = p_post_id;
  v_offset := least(p_offset, greatest(0, (v_count - 1) / 50) * 50);
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at, q.id), '[]'::jsonb) into v_replies from (
    select r.id, r.body, r.created_at, r.nickname, r.is_operator, r.hidden_at is not null as is_hidden,
      (select count(*) from public.anon_board_reports x where x.reply_id = r.id and x.resolved_at is null) as report_count
    from public.anon_board_replies r where r.post_id = p_post_id
    order by r.created_at, r.id limit 50 offset v_offset
  ) q;
  return jsonb_build_object(
    'post', jsonb_build_object(
      'id', v_post.id, 'title', v_post.title, 'body', v_post.body, 'excerpt', left(v_post.body, 110),
      'category', v_post.category, 'color', v_post.color, 'is_private', v_post.is_private, 'context', v_post.context,
      'status', v_post.status, 'created_at', v_post.created_at, 'nickname', v_post.nickname,
      'is_hidden', v_post.hidden_at is not null, 'reply_count', v_count,
      'report_count', (select count(*) from public.anon_board_reports x where x.post_id = p_post_id and x.resolved_at is null)),
    'replies', v_replies, 'replies_more', v_offset + 50 < v_count, 'replies_offset', v_offset);
end;
$$;

-- 운영자 답글. "운영자" 표시는 이 함수로 쓴 답글에만 붙고, 글은 답변 완료가 된다
create or replace function public.anon_board_admin_reply(p_request_id uuid, p_post_id uuid, p_body text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(p_body, E' \n\r\t');
  v_old public.anon_board_replies%rowtype;
  v_id uuid;
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_request_id is null or v_body is null then raise exception 'invalid input' using errcode = '22023'; end if;
  perform public.anon_board_lock();
  if not exists (select 1 from public.anon_board_posts p where p.id = p_post_id) then raise exception 'not found' using errcode = 'P0002'; end if;
  select * into v_old from public.anon_board_replies r where r.operator_id = v_uid and r.request_id = p_request_id;
  if found then
    if v_old.post_id = p_post_id and v_old.body = v_body then return v_old.id; end if;
    raise exception 'request already used' using errcode = '22023';
  end if;
  insert into public.anon_board_replies(post_id, is_operator, operator_id, request_id, body)
    values (p_post_id, true, v_uid, p_request_id, v_body) returning id into v_id;
  update public.anon_board_posts set status = 'answered' where id = p_post_id;
  return v_id;
end;
$$;

create or replace function public.anon_board_admin_status(p_post_id uuid, p_status text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('open', 'answered') then raise exception 'invalid status' using errcode = '22023'; end if;
  update public.anon_board_posts set status = p_status where id = p_post_id;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

-- 숨기기(p_hidden = true)·되돌리기(false). 어느 쪽이든 쌓인 신고는 확인한 것으로 처리한다("문제 없음"은 false로 부른다)
create or replace function public.anon_board_admin_hide(p_kind text, p_id uuid, p_hidden boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_hidden is null then raise exception 'invalid input' using errcode = '22023'; end if;
  if p_kind = 'post' then update public.anon_board_posts set hidden_at = case when p_hidden then now() end where id = p_id;
  elsif p_kind = 'reply' then update public.anon_board_replies set hidden_at = case when p_hidden then now() end where id = p_id;
  else raise exception 'invalid kind' using errcode = '22023';
  end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  update public.anon_board_reports set resolved_at = now()
    where resolved_at is null and ((p_kind = 'post' and post_id = p_id) or (p_kind = 'reply' and reply_id = p_id));
end;
$$;

create or replace function public.anon_board_admin_delete(p_kind text, p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not public.board_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  if p_kind = 'post' then delete from public.anon_board_posts where id = p_id;
  elsif p_kind = 'reply' then delete from public.anon_board_replies where id = p_id;
  else raise exception 'invalid kind' using errcode = '22023';
  end if;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end;
$$;

-- ── 실행 권한: 먼저 모두 막고, 필요한 것만 연다 ──
revoke all on function
  public.anon_board_device(text, boolean),
  public.anon_board_nickname_ok(text),
  public.anon_board_lock(),
  public.anon_board_count(text, text),
  public.anon_board_list(text, integer, text, boolean, text),
  public.anon_board_get(text, uuid, integer),
  public.anon_board_create(text, uuid, text, text, text, text, text, boolean, text),
  public.anon_board_reply(text, uuid, uuid, text, text),
  public.anon_board_delete(text, text, uuid),
  public.anon_board_report(text, text, uuid),
  public.anon_board_admin_list(integer, text, text),
  public.anon_board_admin_get(uuid, integer),
  public.anon_board_admin_reply(uuid, uuid, text),
  public.anon_board_admin_status(uuid, text),
  public.anon_board_admin_hide(text, uuid, boolean),
  public.anon_board_admin_delete(text, uuid)
from public, anon, authenticated;

grant execute on function
  public.anon_board_list(text, integer, text, boolean, text),
  public.anon_board_get(text, uuid, integer),
  public.anon_board_create(text, uuid, text, text, text, text, text, boolean, text),
  public.anon_board_reply(text, uuid, uuid, text, text),
  public.anon_board_delete(text, text, uuid),
  public.anon_board_report(text, text, uuid)
to anon;

grant execute on function
  public.anon_board_admin_list(integer, text, text),
  public.anon_board_admin_get(uuid, integer),
  public.anon_board_admin_reply(uuid, uuid, text),
  public.anon_board_admin_status(uuid, text),
  public.anon_board_admin_hide(text, uuid, boolean),
  public.anon_board_admin_delete(text, uuid)
to authenticated;

commit;

notify pgrst, 'reload schema';
select '익명 게시판 준비 완료' as "결과";
