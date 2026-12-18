// Stacktory 계정 삭제 함수 (Supabase Edge Function: delete-account)
// 로그인한 사람이 자기 계정을 지운다(App Store 규칙: 앱 안에서 계정 삭제 가능해야 함).
// - 요청에 담긴 로그인 토큰으로 "누구인지"를 서버가 직접 확인한다. 다른 사람 계정은 지울 수 없다.
// - 계정(auth.users)을 지우면 profiles·progress·게시판 글/댓글·관리자 등록이 함께 지워지고(on delete cascade),
//   공지사항은 글쓴이 칸만 비워진다(on delete set null).
// - 관리자 키는 Supabase가 함수에 넣어 주는 환경 변수에만 있다(앱·저장소에 없음).
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply(405, { error: 'method' })

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
  if (!jwt) return reply(401, { error: 'auth' })

  const url = Deno.env.get('SUPABASE_URL') ?? ''
  // 새 방식(secret 키 목록)을 먼저 쓰고, 없으면 예전 service_role 키
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  try {
    key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? key
  } catch {
    /* 예전 키 사용 */
  }
  if (!url || !key) return reply(500, { error: 'server_key' })
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  // 토큰이 진짜인지, 누구의 것인지 인증 서버에 묻는다
  const { data, error } = await admin.auth.getUser(jwt)
  if (error || !data.user) return reply(401, { error: 'auth' })

  const { error: delErr } = await admin.auth.admin.deleteUser(data.user.id)
  if (delErr) return reply(500, { error: 'delete_failed' })

  return reply(200, { ok: true })
})
