import { createClient } from 'npm:@supabase/supabase-js@2'
import webPush from 'npm:web-push@3.6.7'
import { timingSafeEqual } from 'node:crypto'

const endpointHost = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  const expected = Deno.env.get('MESSAGE_PUSH_WEBHOOK_SECRET')
  const supplied = request.headers.get('x-message-push-secret')
  const encode = (value: string) => new TextEncoder().encode(value)
  if (!expected || !supplied || encode(expected).length !== encode(supplied).length || !timingSafeEqual(encode(expected), encode(supplied))) {
    return new Response(null, { status: 401 })
  }

  const event = await request.json().catch(() => null)
  const id = event?.record?.message_id
  if (event?.type !== 'INSERT' || event?.table !== 'dm_push_events' || typeof id !== 'string' || !uuid.test(id)) {
    return new Response(null, { status: 400 })
  }
  const publicKey = Deno.env.get('MESSAGE_PUSH_PUBLIC_KEY')
  const privateKey = Deno.env.get('MESSAGE_PUSH_PRIVATE_KEY')
  const subject = Deno.env.get('MESSAGE_PUSH_SUBJECT')
  if (!publicKey || !privateKey || !subject) return new Response(null, { status: 503 })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: eventRow, error: eventError } = await db.from('dm_push_events').select('message_id').eq('message_id', id).maybeSingle()
  if (eventError) return new Response(null, { status: 503 })
  if (!eventRow) return new Response(null, { status: 204 })
  const { data: message, error: messageError } = await db.from('direct_messages').select('recipient_id, created_at').eq('id', id).maybeSingle()
  if (messageError) return new Response(null, { status: 503 })
  if (!message) return new Response(null, { status: 204 })
  if (Date.now() - Date.parse(message.created_at) > 86_400_000) {
    const { error } = await db.from('dm_push_events').delete().eq('message_id', id)
    return new Response(null, { status: error ? 503 : 204 })
  }
  const { data: targets, error: targetError } = await db.from('dm_push_subscriptions').select('endpoint, p256dh, auth_key').eq('user_id', message.recipient_id)
  if (targetError) return new Response(null, { status: 503 })

  const results = await Promise.allSettled(targets.map(async ({ endpoint, p256dh, auth_key }) => {
    const url = new URL(endpoint)
    if (url.protocol !== 'https:' || url.port || url.username || url.password || !endpointHost.test(url.hostname)) throw new Error('Unknown push endpoint')
    const details = webPush.generateRequestDetails({ endpoint, keys: { p256dh, auth: auth_key } }, JSON.stringify({ messageId: id }), {
      vapidDetails: { subject, publicKey, privateKey },
      TTL: 3600,
    })
    const headers = new Headers(details.headers)
    headers.delete('content-length')
    const response = await fetch(endpoint, {
      method: details.method,
      headers,
      body: new Uint8Array(details.body),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    })
    await response.body?.cancel()
    if (response.status === 404 || response.status === 410) {
      const { error } = await db.from('dm_push_subscriptions').delete().eq('endpoint', endpoint).eq('user_id', message.recipient_id).eq('auth_key', auth_key)
      if (error) throw error
    } else if (!response.ok) {
      throw new Error('Push delivery failed')
    }
  }))
  if (results.some((result) => result.status === 'rejected')) return new Response(null, { status: 503 })
  const { error } = await db.from('dm_push_events').delete().eq('message_id', id)
  return new Response(null, { status: error ? 503 : 204 })
})
