// 문의에서 "이 기기"를 알아보는 비밀 값. 이 기기에만 저장하고 백업 파일에는 넣지 않는다.
// 비밀 값은 문의를 보낼 때 처음 만든다. 서버는 이 값의 해시만 저장한다(supabase/anon-board.sql).
import { KEY_PREFIX } from './env'

export const DEVICE_KEY = KEY_PREFIX + 'cloud-quest-board-device-v1'

// 저장 공간을 못 쓰는 브라우저에서는 앱을 닫을 때까지만 기억한다
const memory = new Map<string, string>()
function get(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null
  } catch {
    return memory.get(key) ?? null
  }
}
function set(key: string, value: string) {
  memory.set(key, value)
  try {
    localStorage.setItem(key, value)
  } catch {
    /* 위 memory에 남아 있다 */
  }
}

/** 이 기기의 비밀 값. 아직 없으면 빈 글자(읽기만 할 때는 만들지 않는다) */
export function deviceKey(): string {
  const v = get(DEVICE_KEY)
  return v && /^[0-9a-f]{64}$/.test(v) ? v : ''
}

export function ensureDeviceKey(): string {
  const old = deviceKey()
  if (old) return old
  const v = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')
  set(DEVICE_KEY, v)
  return v
}
