-- old-login-close.sql 되돌리기. 거둔 권한 30개와 실시간 전달을 원래대로 다시 엽니다(schema.sql, ranking-stars.sql, 예전 메시지 SQL의 권한과 같음).
-- 실행하면 예전 계정으로 랭킹(다른 사람의 닉네임과 상태메시지), 자기 기록과 프로필, 1:1 메시지를 다시 쓸 수 있습니다. 자료는 바꾸지 않습니다.
begin;

grant execute on function
  public.get_ranking(), public.save_progress(jsonb, bigint, boolean, jsonb),
  public.dm_inbox(), public.dm_mark_read(uuid), public.dm_send(uuid, uuid, text), public.dm_thread(uuid, timestamptz, uuid), public.dm_unread()
to authenticated;
grant execute on function public.member_count() to anon, authenticated;

grant select on public.profiles, public.progress, public.direct_messages, public.dm_read_cursors, public.dm_push_subscriptions to authenticated;
grant update (nickname, avatar, title, status_msg) on public.profiles to authenticated;
grant insert (id, recipient_id, body) on public.direct_messages to authenticated;
grant insert (peer_id, last_read_at, last_read_id), update (last_read_at, last_read_id) on public.dm_read_cursors to authenticated;
grant delete on public.dm_push_subscriptions to authenticated;
grant insert (endpoint, p256dh, auth_key) on public.dm_push_subscriptions to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'direct_messages') then
    alter publication supabase_realtime add table public.direct_messages;
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';
select '예전 로그인 기능을 다시 엶' as "결과";
