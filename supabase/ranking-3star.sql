-- 설계왕 랭킹 기준 변경(2026-12-04): 별 3개로 완료한 프로젝트만 셉니다.
-- SQL Editor에 이 파일 전체를 붙여 넣고 Run. 여러 번 실행해도 안전합니다.
-- 같은 날 같은 프로젝트를 여러 번 별 3개로 끝내도 1번만 셉니다.
-- 탕비실 인싸(팀워크) 상한은 예전처럼 전체 완료 수로 계산합니다.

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

-- 이미 저장된 기록도 새 기준으로 다시 계산(사무실·팀워크 값은 그대로 유지)
update public.progress set stats = public.rank_stats(data, stats);
