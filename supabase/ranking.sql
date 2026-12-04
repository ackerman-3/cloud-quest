-- 클라우드 퀘스트 랭킹(2026-11-27 추가분)
-- 이미 schema.sql을 실행한 프로젝트에서 SQL Editor에 이 파일 전체를 붙여 넣고 Run.
-- 여러 번 실행해도 안전합니다. 새 프로젝트는 schema.sql 하나만 실행하면 이 내용까지 들어갑니다.

-- ── 5. 프로필 꾸미기: 프로필 이미지·대표 칭호·상태메시지 ──
alter table public.profiles add column if not exists avatar text not null default 'i_laptop';
alter table public.profiles add column if not exists title text not null default '';
alter table public.profiles add column if not exists status_msg text not null default '';
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check check (avatar ~ '^[a-z0-9_]{1,24}$');
alter table public.profiles drop constraint if exists profiles_title_check;
alter table public.profiles add constraint profiles_title_check check (title ~ '^[a-z0-9_]{0,24}$');
alter table public.profiles drop constraint if exists profiles_status_check;
alter table public.profiles add constraint profiles_status_check check (char_length(status_msg) <= 40 and status_msg !~ '[[:cntrl:]]');

-- 로그인 아이디는 다른 참여자에게 보이지 않게: 프로필 직접 조회는 본인만, 랭킹은 get_ranking 함수로
drop policy if exists "members read profiles" on public.profiles;
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using (auth.uid() = id);
grant update (nickname, avatar, title, status_msg) on public.profiles to authenticated;

-- ── 6. 랭킹 기록: 저장할 때마다 서버가 기록에서 계산하거나 상한을 확인 ──
alter table public.progress add column if not exists stats jsonb not null default '{}'::jsonb;

-- 배열이 아니면 빈 배열로
create or replace function public.jarr(v jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'array' then v else '[]'::jsonb end
$$;

-- 숫자가 아니면 0
create or replace function public.jnum(v jsonb)
returns numeric language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number' then greatest((v #>> '{}')::numeric, 0) else 0 end
$$;

-- 분야별 기록
-- projects: 별 3개로 완료한 기록 수(같은 날 같은 프로젝트는 1번). 서버가 직접 셈
-- office:   보유 가구 + 기념품 수. 앱이 계산해 보낸 값을 받되, 구매 기록·에피소드 수로 정한 상한을 넘지 못함
-- teamwork: 동료 3명 팀워크 합계. 앱이 보낸 값을 받되, 간식·대화·완료 기록으로 정한 상한을 넘지 못함
create or replace function public.rank_stats(d jsonb, claimed jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  with base as (
    select
      (select count(distinct (c ->> 'projectId') || '|' || (c ->> 'date')) from jsonb_array_elements(public.jarr(d -> 'completions')) c where c ->> 'stars' = '3') as projects,
      (select count(*) from jsonb_array_elements(public.jarr(d -> 'completions')) c where c ->> 'counted' = 'true') as done,
      (select count(distinct x ->> 'item') from jsonb_array_elements(public.jarr(d -> 'purchases')) x) as bought,
      jsonb_array_length(public.jarr(d -> 'seenEpisodes')) as episodes,
      (select coalesce(sum(public.jnum(g -> 'points')), 0) from jsonb_array_elements(public.jarr(d -> 'gifts')) g) as snack,
      (select count(distinct (t ->> 'to') || '|' || (t ->> 'date')) from jsonb_array_elements(public.jarr(d -> 'talks')) t) as talk_days
  )
  select jsonb_build_object(
    'projects', projects,
    'office', floor(least(public.jnum(claimed -> 'office'), bought + episodes + 11)),
    'teamwork', floor(least(public.jnum(claimed -> 'teamwork'), snack + talk_days * 3 + done * 9))
  )
  from base
$$;

-- 기록 저장 함수: 랭킹 기록(p_stats)을 함께 받는다
drop function if exists public.save_progress(jsonb, bigint, boolean);
create or replace function public.save_progress(p_data jsonb, p_base_rev bigint, p_force boolean default false, p_stats jsonb default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_rev bigint;
  st jsonb := public.rank_stats(p_data, coalesce(p_stats, '{}'::jsonb));
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  update public.progress
     set data = p_data, stats = st, rev = rev + 1, updated_at = now()
   where user_id = uid and (p_force or rev = p_base_rev)
  returning rev into new_rev;

  if new_rev is null then
    if exists (select 1 from public.progress where user_id = uid) then
      return null;
    end if;
    insert into public.progress (user_id, data, stats, rev) values (uid, p_data, st, 1)
    on conflict (user_id) do nothing
    returning rev into new_rev;
  end if;

  return new_rev;
end;
$$;

revoke all on function public.save_progress(jsonb, bigint, boolean, jsonb) from public, anon;
grant execute on function public.save_progress(jsonb, bigint, boolean, jsonb) to authenticated;

-- 이미 저장된 기록도 랭킹 기록을 채워 둔다(앱이 다음에 저장하면 앱 계산값으로 바뀜)
update public.progress set stats = public.rank_stats(data, '{}'::jsonb) where stats = '{}'::jsonb;

-- ── 7. 랭킹 조회: 로그인한 참여자만. 아이디는 내보내지 않음 ──
create or replace function public.get_ranking()
returns table (user_id uuid, nickname text, avatar text, title text, status_msg text, projects bigint, office bigint, teamwork bigint, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nickname, p.avatar, p.title, p.status_msg,
         coalesce((g.stats ->> 'projects')::bigint, 0),
         coalesce((g.stats ->> 'office')::bigint, 0),
         coalesce((g.stats ->> 'teamwork')::bigint, 0),
         p.id = auth.uid()
    from public.profiles p
    left join public.progress g on g.user_id = p.id
   where auth.uid() is not null
$$;

revoke all on function public.get_ranking() from public, anon;
grant execute on function public.get_ranking() to authenticated;

-- 계산용 함수는 API로 직접 부르지 못하게
revoke all on function public.jarr(jsonb) from public, anon, authenticated;
revoke all on function public.jnum(jsonb) from public, anon, authenticated;
revoke all on function public.rank_stats(jsonb, jsonb) from public, anon, authenticated;

-- ════ 이하 2026-12-04 변경(supabase/ranking-stars.sql과 같은 내용): 설계왕 별 3개 기준 + 동점은 먼저 도달한 사람이 위 + 별 2·1개 완료 수 ════
-- 랭킹 변경(2026-12-04) 최종본. SQL Editor에 이 파일 전체를 붙여 넣고 Run. 여러 번 실행해도 안전합니다.
-- ranking-3star.sql, ranking-tiebreak.sql 내용이 모두 들어 있어서 이 파일만 실행하면 됩니다.
--   1) 설계왕 = 별 3개 완료만(같은 날 같은 프로젝트는 1번)
--   2) 동점이면 그 점수에 먼저 도달한 사람이 위
--   3) 설계왕 순위 밖인 사람에게 보여 줄 별 2개·별 1개 완료 수(projects2, projects1)
--      같은 날 같은 프로젝트는 그날 가장 좋은 별점 1번만 셈. 그날 별 3개가 있으면 projects에만 들어감
--
-- 도달 시각(밀리초, stats에 저장)
--   projects_at: 완료 기록의 시각으로 계산. 기존 기록도 정확함
--   office_at, teamwork_at: 저장할 때 점수가 바뀌면 그 시각으로 갱신, 그대로면 유지.
--                           기존 기록은 알 수 없어서 마지막 저장 시각으로 채움

-- 분야별 기록
-- projects: 별 3개로 완료한 기록 수(같은 날 같은 프로젝트는 1번). 서버가 직접 셈
-- projects2, projects1: 그날 가장 좋은 별점이 2개·1개인 완료 수(순위에는 쓰지 않고 표시만)
-- office:   보유 가구 + 기념품 수. 앱이 계산해 보낸 값을 받되, 구매 기록·에피소드 수로 정한 상한을 넘지 못함
-- teamwork: 동료 3명 팀워크 합계. 앱이 보낸 값을 받되, 간식·대화·전체 완료 기록으로 정한 상한을 넘지 못함
create or replace function public.rank_stats(d jsonb, claimed jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  with base as (
    select
      (select count(distinct (c ->> 'projectId') || '|' || (c ->> 'date')) from jsonb_array_elements(public.jarr(d -> 'completions')) c where c ->> 'stars' = '3') as projects,
      (select max(t) from (
         select min(public.jnum(c -> 'ts')) as t
           from jsonb_array_elements(public.jarr(d -> 'completions')) c
          where c ->> 'stars' = '3'
          group by c ->> 'projectId', c ->> 'date') k) as projects_at,
      (select count(*) filter (where best = 2) from (
         select max(public.jnum(c -> 'stars')) as best
           from jsonb_array_elements(public.jarr(d -> 'completions')) c
          group by c ->> 'projectId', c ->> 'date') k) as projects2,
      (select count(*) filter (where best = 1) from (
         select max(public.jnum(c -> 'stars')) as best
           from jsonb_array_elements(public.jarr(d -> 'completions')) c
          group by c ->> 'projectId', c ->> 'date') k) as projects1,
      (select count(*) from jsonb_array_elements(public.jarr(d -> 'completions')) c where c ->> 'counted' = 'true') as done,
      (select count(distinct x ->> 'item') from jsonb_array_elements(public.jarr(d -> 'purchases')) x) as bought,
      jsonb_array_length(public.jarr(d -> 'seenEpisodes')) as episodes,
      (select coalesce(sum(public.jnum(g -> 'points')), 0) from jsonb_array_elements(public.jarr(d -> 'gifts')) g) as snack,
      (select count(distinct (t ->> 'to') || '|' || (t ->> 'date')) from jsonb_array_elements(public.jarr(d -> 'talks')) t) as talk_days
  )
  select jsonb_build_object(
    'projects', projects,
    'projects_at', floor(projects_at),
    'projects2', projects2,
    'projects1', projects1,
    'office', floor(least(public.jnum(claimed -> 'office'), bought + episodes + 11)),
    'teamwork', floor(least(public.jnum(claimed -> 'teamwork'), snack + talk_days * 3 + done * 9))
  )
  from base
$$;

-- 사무실·팀워크 도달 시각: 점수가 그대로면 예전 시각 유지, 바뀌었으면 지금(at_ms)
create or replace function public.rank_times(old jsonb, st jsonb, at_ms bigint)
returns jsonb language sql immutable set search_path = '' as $$
  select st || jsonb_build_object(
    'office_at', case when old -> 'office' = st -> 'office' and jsonb_typeof(old -> 'office_at') = 'number'
                      then old -> 'office_at' else to_jsonb(at_ms) end,
    'teamwork_at', case when old -> 'teamwork' = st -> 'teamwork' and jsonb_typeof(old -> 'teamwork_at') = 'number'
                        then old -> 'teamwork_at' else to_jsonb(at_ms) end
  )
$$;

-- 기록 저장 함수(인자는 그대로): 도달 시각을 함께 기록
create or replace function public.save_progress(p_data jsonb, p_base_rev bigint, p_force boolean default false, p_stats jsonb default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_rev bigint;
  old jsonb;
  st jsonb;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  select g.stats into old from public.progress g where g.user_id = uid;
  st := public.rank_times(coalesce(old, '{}'::jsonb),
                          public.rank_stats(p_data, coalesce(p_stats, '{}'::jsonb)),
                          floor(extract(epoch from clock_timestamp()) * 1000)::bigint);

  update public.progress
     set data = p_data, stats = st, rev = rev + 1, updated_at = now()
   where user_id = uid and (p_force or rev = p_base_rev)
  returning rev into new_rev;

  if new_rev is null then
    if exists (select 1 from public.progress where user_id = uid) then
      return null;
    end if;
    insert into public.progress (user_id, data, stats, rev) values (uid, p_data, st, 1)
    on conflict (user_id) do nothing
    returning rev into new_rev;
  end if;

  return new_rev;
end;
$$;

revoke all on function public.save_progress(jsonb, bigint, boolean, jsonb) from public, anon;
grant execute on function public.save_progress(jsonb, bigint, boolean, jsonb) to authenticated;

-- 랭킹 조회: 분야별 도달 시각(밀리초)과 별 2개·1개 완료 수도 돌려줌. 반환 형식이 바뀌어 지우고 다시 만든다
drop function if exists public.get_ranking();
create function public.get_ranking()
returns table (user_id uuid, nickname text, avatar text, title text, status_msg text,
               projects bigint, office bigint, teamwork bigint, is_me boolean,
               projects_at bigint, office_at bigint, teamwork_at bigint,
               projects2 bigint, projects1 bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nickname, p.avatar, p.title, p.status_msg,
         coalesce((g.stats ->> 'projects')::bigint, 0),
         coalesce((g.stats ->> 'office')::bigint, 0),
         coalesce((g.stats ->> 'teamwork')::bigint, 0),
         p.id = auth.uid(),
         (g.stats ->> 'projects_at')::numeric::bigint,
         (g.stats ->> 'office_at')::numeric::bigint,
         (g.stats ->> 'teamwork_at')::numeric::bigint,
         coalesce((g.stats ->> 'projects2')::bigint, 0),
         coalesce((g.stats ->> 'projects1')::bigint, 0)
    from public.profiles p
    left join public.progress g on g.user_id = p.id
   where auth.uid() is not null
$$;

revoke all on function public.get_ranking() from public, anon;
grant execute on function public.get_ranking() to authenticated;

-- 계산용 함수는 API로 직접 부르지 못하게
revoke all on function public.rank_times(jsonb, jsonb, bigint) from public, anon, authenticated;

-- 이미 저장된 기록을 새 기준으로 다시 계산. 사무실·팀워크 도달 시각이 없으면 마지막 저장 시각으로 채움
update public.progress
   set stats = public.rank_times(stats, public.rank_stats(data, stats),
                                 floor(extract(epoch from updated_at) * 1000)::bigint);
