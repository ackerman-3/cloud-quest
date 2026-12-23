// 서버 함수 호출(로그인 없음). 공개용 키만 보내므로 서버는 늘 "이름 없는 방문자"로 다룬다.
import { API_KEY, API_URL, serverEnabled } from './data/server'

/** unready: 서버에 아직 기능이 없음 · offline: 연결 안 됨 · rate_device/rate_all: 횟수 제한 · missing: 없거나 볼 수 없음 · input: 형식 오류 · nickname: 쓸 수 없는 닉네임 · auth: 권한 없음 */
export type ServerErrorKind = 'unready' | 'offline' | 'rate_device' | 'rate_all' | 'missing' | 'input' | 'nickname' | 'auth' | 'other'
export class ServerError extends Error {
  kind: ServerErrorKind
  constructor(kind: ServerErrorKind) {
    super(kind)
    this.kind = kind
  }
}

/** 서버(PostgREST)가 돌려준 오류 번호를 종류로. 운영자 페이지도 같이 쓴다 */
export function errorKind(e: { code?: string; message?: string }): ServerErrorKind {
  const code = e.code ?? ''
  if (code === 'PGRST202' || code === '42P01' || code === '42883') return 'unready'
  if (code === 'PT429') return e.message === 'rate_device' ? 'rate_device' : 'rate_all'
  if (code === 'P0002') return 'missing'
  if (code === '42501' || code.startsWith('PGRST3')) return 'auth'
  if (code === '22023' && e.message === 'bad_nickname') return 'nickname'
  if (code === '22023' || code === '23514' || code === '23502' || code === '22P02') return 'input'
  if (!code && /fetch|network|load failed|abort/i.test(e.message ?? '')) return 'offline'
  return 'other'
}

export async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!serverEnabled) throw new ServerError('unready')
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 15000)
  try {
    const res = await fetch(`${API_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(args),
      signal: stop.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    const text = await res.text()
    if (res.ok) return (text ? JSON.parse(text) : null) as T
    let body: { code?: string; message?: string } = {}
    try {
      body = JSON.parse(text)
    } catch {
      /* 오류 내용이 JSON이 아니면 종류를 모르는 오류로 둔다 */
    }
    throw new ServerError(errorKind({ ...body, code: body.code ?? String(res.status) }))
  } catch (e) {
    throw e instanceof ServerError ? e : new ServerError('offline')
  } finally {
    clearTimeout(timer)
  }
}
