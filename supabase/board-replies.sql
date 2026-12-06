-- 문의 게시판 대댓글(답글). board.sql을 이미 실행한 프로젝트에서 SQL Editor로 이 파일 전체를 한 번 실행하세요.
-- 여러 번 실행해도 안전합니다(있으면 건너뛰거나 같은 내용으로 다시 만듦). 기존 글·댓글은 그대로 남습니다.
--
-- 규칙
-- - 답글은 한 단계만: 댓글에만 답글을 달 수 있고, 답글에 다시 답글을 달면 같은 댓글 아래에 붙는다(앱에서 처리).
-- - 답글이 보이는 조건: (1) 원래 댓글이 보이는 사람이어야 하고, (2) 비밀 답글이면 답글쓴이·원 댓글쓴이·글쓴이·운영자만.
-- - 비밀글의 답글, 비밀 댓글의 답글은 자동으로 비밀 답글이 된다.
-- - 댓글을 지우면 그 아래 답글도 함께 지워진다.
-- - 운영자가 답글을 달아도 답변 완료로 표시된다(댓글과 같음).
begin;

alter table public.board_comments add column if not exists parent_id uuid references public.board_comments(id) on delete cascade;
create index if not exists board_comments_parent on public.board_comments(parent_id);

-- 댓글·답글을 이 사용자가 볼 수 있는가(글 자체를 볼 수 있는지는 호출하는 쪽에서 따로 검사)
create or replace function public.board_comment_visible(p_secret boolean, p_author uuid, p_parent uuid, p_post_author uuid, p_uid uuid, p_admin boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_uid is not null and (p_admin or (
    (not p_secret or p_author = p_uid or p_post_author = p_uid
      or (p_parent is not null and exists(select 1 from public.board_comments pc where pc.id = p_parent and pc.author_id = p_uid)))
    and (p_parent is null or exists(select 1 from public.board_comments pc where pc.id = p_parent
      and (not pc.is_secret or pc.author_id = p_uid or p_post_author = p_uid)))
  ))
$$;
revoke all on function public.board_comment_visible(boolean, uuid, uuid, uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.board_comment_visible(boolean, uuid, uuid, uuid, uuid, boolean) to authenticated;

drop policy if exists "board visible comments" on public.board_comments;
create policy "board visible comments" on public.board_comments for select to authenticated
  using (exists (
    select 1 from public.board_posts p where p.id = post_id
      and (not p.is_secret or p.author_id = (select auth.uid()) or (select public.board_is_admin()))
      and public.board_comment_visible(board_comments.is_secret, board_comments.author_id, board_comments.parent_id, p.author_id, (select auth.uid()), (select public.board_is_admin()))
  ));

-- 목록: 댓글 수에 보이는 답글도 포함
create or replace function public.board_list(p_offset integer default 0, p_category text default 'all', p_mine boolean default false, p_search text default '')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.board_is_admin();
  v_rows jsonb;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_offset is null or p_offset < 0 or p_offset > 100000 or p_category is null or p_category not in ('all','inquiry','idea','bug') or p_mine is null or p_search is null or char_length(p_search)>80 then
    raise exception 'invalid filter' using errcode = '22023';
  end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc, q.id desc), '[]'::jsonb) into v_rows from (
    select p.id, p.title, left(p.body, 110) as excerpt, p.category, p.color, p.is_secret, p.status, p.created_at,
      coalesce(pr.nickname, '탈퇴한 동료') as nickname, p.author_id = v_uid as is_mine,
      (select count(*) from public.board_comments c where c.post_id=p.id
        and public.board_comment_visible(c.is_secret, c.author_id, c.parent_id, p.author_id, v_uid, v_admin)) as comment_count
    from public.board_posts p left join public.profiles pr on pr.id=p.author_id
    where (not p.is_secret or p.author_id=v_uid or v_admin)
      and (p_category='all' or p.category=p_category) and (not p_mine or p.author_id=v_uid)
      and (p_search='' or strpos(lower(p.title), lower(p_search))>0 or strpos(lower(p.body), lower(p_search))>0)
    order by p.created_at desc, p.id desc limit 21 offset p_offset
  ) q;
  return jsonb_build_object('posts', (select coalesce(jsonb_agg(e.value order by e.ordinality),'[]'::jsonb) from jsonb_array_elements(v_rows) with ordinality e(value,ordinality) where e.ordinality<=20), 'has_more', jsonb_array_length(v_rows)>20);
end;
$$;

-- 글 열기: 답글은 원 댓글 바로 아래에 오도록 정렬하고 parent_id를 함께 돌려준다
create or replace function public.board_get(p_post_id uuid, p_comments_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.board_is_admin();
  v_post public.board_posts%rowtype;
  v_comments jsonb;
  v_count integer;
  v_offset integer;
begin
  if v_uid is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into v_post from public.board_posts p where p.id=p_post_id and (not p.is_secret or p.author_id=v_uid or v_admin);
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_comments_offset is null or p_comments_offset<0 or p_comments_offset>100000 then raise exception 'invalid offset' using errcode='22023'; end if;
  select count(*) into v_count from public.board_comments c where c.post_id=p_post_id
    and public.board_comment_visible(c.is_secret, c.author_id, c.parent_id, v_post.author_id, v_uid, v_admin);
  v_offset := least(p_comments_offset, greatest(0, (v_count-1)/50)*50);
  select coalesce(jsonb_agg(to_jsonb(q) - 'root_at' - 'root_id' order by q.root_at, q.root_id, q.parent_id nulls first, q.created_at, q.id),'[]'::jsonb) into v_comments from (
    select c.id,c.parent_id,c.body,c.is_secret,c.created_at,coalesce(pr.nickname,'탈퇴한 동료') as nickname,
      c.author_id=v_uid as is_mine,exists(select 1 from public.board_admins a where a.user_id=c.author_id) as is_admin,
      coalesce(pc.created_at, c.created_at) as root_at, coalesce(c.parent_id, c.id) as root_id
    from public.board_comments c
      left join public.profiles pr on pr.id=c.author_id
      left join public.board_comments pc on pc.id=c.parent_id
    where c.post_id=p_post_id and public.board_comment_visible(c.is_secret, c.author_id, c.parent_id, v_post.author_id, v_uid, v_admin)
    order by coalesce(pc.created_at, c.created_at), coalesce(c.parent_id, c.id), c.parent_id nulls first, c.created_at, c.id
    limit 50 offset v_offset
  ) q;
  return jsonb_build_object('post',jsonb_build_object(
    'id',v_post.id,'title',v_post.title,'body',v_post.body,'excerpt',left(v_post.body,110),
    'category',v_post.category,'color',v_post.color,'is_secret',v_post.is_secret,'status',v_post.status,
    'created_at',v_post.created_at,'nickname',(select pr.nickname from public.profiles pr where pr.id=v_post.author_id),
    'is_mine',v_post.author_id=v_uid,'comment_count',v_count),
    'comments',v_comments,'comments_more',v_offset+50<v_count,'comments_offset',v_offset);
end;
$$;

-- 답글 달기. 원 댓글은 답글이 아닌 댓글이어야 하고, 이 사용자가 볼 수 있어야 한다
create or replace function public.board_reply(p_parent_id uuid, p_body text, p_secret boolean, p_request_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.board_is_admin();
  v_parent public.board_comments%rowtype;
  v_post public.board_posts%rowtype;
  v_secret boolean;
  v_id uuid;
begin
  if v_uid is null then raise exception 'not signed in' using errcode='42501'; end if;
  if p_request_id is null or p_secret is null or p_parent_id is null then raise exception 'invalid input' using errcode='22023'; end if;
  select * into v_parent from public.board_comments c where c.id=p_parent_id;
  if not found then raise exception 'not allowed' using errcode='42501'; end if;
  select * into v_post from public.board_posts p where p.id=v_parent.post_id and (not p.is_secret or p.author_id=v_uid or v_admin);
  if not found then raise exception 'not allowed' using errcode='42501'; end if;
  if not public.board_comment_visible(v_parent.is_secret, v_parent.author_id, v_parent.parent_id, v_post.author_id, v_uid, v_admin) then
    raise exception 'not allowed' using errcode='42501';
  end if;
  if v_parent.parent_id is not null then raise exception 'reply to reply' using errcode='22023'; end if;
  v_secret := p_secret or v_parent.is_secret or v_post.is_secret;
  insert into public.board_comments(post_id,parent_id,author_id,request_id,body,is_secret)
    values(v_post.id,v_parent.id,v_uid,p_request_id,btrim(p_body,E' \n\r\t'),v_secret)
    on conflict(author_id,request_id) do nothing returning id into v_id;
  if v_id is null then
    select c.id into v_id from public.board_comments c where c.author_id=v_uid and c.request_id=p_request_id
      and c.parent_id=v_parent.id and c.body=btrim(p_body,E' \n\r\t') and c.is_secret=v_secret;
    if v_id is null then raise exception 'request already used' using errcode='22023'; end if;
  end if;
  if v_admin then update public.board_posts set status='answered' where id=v_post.id; end if;
  return v_id;
end;
$$;
revoke all on function public.board_reply(uuid,text,boolean,uuid) from public, anon, authenticated;
grant execute on function public.board_reply(uuid,text,boolean,uuid) to authenticated;

commit;
