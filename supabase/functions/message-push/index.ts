// 클라우드 퀘스트 1:1 메시지 푸시 알림 (Supabase Edge Function: message-push)
// 메시지를 보낸 앱이 보낸 직후 이 함수를 부른다. 대시보드에서 Verify JWT는 끈다(signup과 같음).
// 새 API 키(sb_publishable_…)를 쓰는 프로젝트는 플랫폼 JWT 확인이 401을 낼 수 있어서, 로그인 확인은 아래 코드(auth.getUser)가 직접 한다.
// - 보낸 사람 본인의 방금 보낸 메시지에 대해서만, 메시지마다 한 번만 보낸다.
// - 알림에는 보낸 사람 닉네임만 담고 메시지 내용은 담지 않는다.
// - Web Push 암호화(RFC 8291)와 VAPID 서명(RFC 8292)은 외부 라이브러리 없이 WebCrypto로 직접 한다.
// 필요한 Secrets: MESSAGE_PUSH_PUBLIC_KEY, MESSAGE_PUSH_PRIVATE_KEY, MESSAGE_PUSH_SUBJECT(mailto:주소)

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/
const FRESH_MS = 10 * 60 * 1000

// ───────────── Web Push (WebCrypto) ─────────────
const enc = new TextEncoder()

export function b64u(bytes: Uint8Array) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function unb64u(text: string) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}
function concat(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let i = 0
  for (const p of parts) {
    out.set(p, i)
    i += p.length
  }
  return out
}
async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data as BufferSource))
}

/** VAPID 서명 키(공개 65바이트 + 비공개 32바이트, base64url) → ECDSA 서명 키 */
async function vapidSigningKey(publicKey: string, privateKey: string) {
  const pub = unb64u(publicKey)
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('MESSAGE_PUSH_PUBLIC_KEY 형식이 아니에요')
  const jwk = { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), d: privateKey, ext: true }
  return crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
}

/** VAPID 인증 헤더(RFC 8292) */
export async function vapidAuth(endpoint: string, subject: string, publicKey: string, privateKey: string) {
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })))
  const key = await vapidSigningKey(publicKey, privateKey)
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`)))
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${publicKey}`
}

/** 알림 내용 암호화(RFC 8291, aes128gcm) */
export async function encryptPayload(p256dh: string, auth: string, payload: Uint8Array) {
  const uaPublic = unb64u(p256dh)
  const authSecret = unb64u(auth)
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const as = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey))
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256))

  const prkKey = await hmac(authSecret, shared)
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const prk = await hmac(salt, ikm)
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16)
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12)

  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(payload, new Uint8Array([2]))))
  const rs = new Uint8Array([0, 0, 16, 0]) // 레코드 크기 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, sealed)
}

/** 기기 하나에 알림 보내기. 응답 상태 코드를 돌려준다 */
export async function sendPush(
  sub: { endpoint: string; p256dh: string; auth_key: string },
  payload: unknown,
  vapid: { subject: string; publicKey: string; privateKey: string },
) {
  const url = new URL(sub.endpoint)
  if (url.protocol !== 'https:' || url.port || url.username || url.password || !PUSH_HOST.test(url.hostname)) return 400
  const body = await encryptPayload(sub.p256dh, sub.auth_key, enc.encode(JSON.stringify(payload)))
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidAuth(sub.endpoint, vapid.subject, vapid.publicKey, vapid.privateKey),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'high',
    },
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  await res.body?.cancel()
  return res.status
}

// ───────────── 함수 본체 ─────────────
function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply(405, { error: 'method' })

  const vapid = {
    publicKey: Deno.env.get('MESSAGE_PUSH_PUBLIC_KEY')?.trim() ?? '',
    privateKey: Deno.env.get('MESSAGE_PUSH_PRIVATE_KEY')?.trim() ?? '',
    subject: Deno.env.get('MESSAGE_PUSH_SUBJECT')?.trim() ?? '',
  }
  if (!vapid.publicKey || !vapid.privateKey || !vapid.subject) return reply(500, { error: 'secrets_not_set' })

  const body = await req.json().catch(() => null)
  const messageId = String(body?.messageId ?? '')
  if (!UUID.test(messageId)) return reply(400, { error: 'bad_request' })

  const { createClient } = await import('npm:@supabase/supabase-js@2')
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  try {
    key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? key
  } catch {
    /* 예전 키 사용 */
  }
  const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', key, { auth: { persistSession: false } })

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: who } = await db.auth.getUser(token)
  const me = who?.user?.id
  if (!me) return reply(401, { error: 'login' })

  const { data: msg, error: msgErr } = await db.from('direct_messages').select('sender_id, recipient_id, created_at').eq('id', messageId).maybeSingle()
  if (msgErr) return reply(503, { error: 'db' })
  if (!msg || msg.sender_id !== me) return reply(404, { error: 'message' })
  if (Date.now() - Date.parse(msg.created_at) > FRESH_MS) return reply(200, { sent: 0, skipped: 'old' })

  // 메시지마다 한 번만
  const { error: dupErr } = await db.from('dm_push_sent').insert({ message_id: messageId })
  if (dupErr) return reply(200, { sent: 0, skipped: dupErr.code === '23505' ? 'already' : 'db' })

  const { data: subs, error: subErr } = await db.from('dm_push_subscriptions').select('endpoint, p256dh, auth_key').eq('user_id', msg.recipient_id)
  if (subErr) return reply(503, { error: 'db' })
  if (!subs?.length) return reply(200, { sent: 0, skipped: 'no_device' })

  const { data: prof } = await db.from('profiles').select('nickname').eq('id', me).maybeSingle()
  const payload = { title: 'Cloud Quest', body: prof?.nickname ? `${prof.nickname}님이 메시지를 보냈어요.` : '새 메시지가 도착했어요.', from: me }

  let sent = 0
  const failed: number[] = []
  for (const s of subs) {
    const status = await sendPush(s, payload, vapid).catch(() => 0)
    if (status >= 200 && status < 300) sent++
    else {
      failed.push(status)
      // 만료·해지된 기기 구독은 지운다
      if (status === 404 || status === 410) await db.from('dm_push_subscriptions').delete().eq('endpoint', s.endpoint)
    }
  }
  return reply(200, { sent, failed })
}

// Deno에서만 서버를 띄운다(로컬 검사 스크립트는 위 함수들만 가져다 쓴다)
type DenoLike = { serve: (h: (r: Request) => Promise<Response>) => void; env: { get: (k: string) => string | undefined } }
const Deno = (globalThis as unknown as { Deno?: DenoLike }).Deno as DenoLike
if (Deno?.serve) Deno.serve(handle)
