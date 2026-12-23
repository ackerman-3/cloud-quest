// 공지사항 불러오기. 누구나 읽을 수 있고, 쓰기·수정·삭제는 운영자 페이지(src/admin)에서만 한다.
import { useSyncExternalStore } from 'react'
import { serverEnabled } from './data/server'
import { unseenCount, type Notice } from './data/notices'
import { KEY_PREFIX } from './env'
import { rpc, ServerError } from './server'

const SEEN_KEY = KEY_PREFIX + 'cloud-quest-notices-seen-v1'

interface NoticeState {
  notices: Notice[] | null
  error: string | null
  seen: string[]
}
function loadSeen(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
let state: NoticeState = { notices: null, error: null, seen: typeof localStorage === 'undefined' ? [] : loadSeen() }
const listeners = new Set<() => void>()
const set = (next: Partial<NoticeState>) => {
  state = { ...state, ...next }
  listeners.forEach((f) => f())
}
let request = 0

export async function refreshNotices() {
  if (!serverEnabled) return
  const mine = ++request
  try {
    const r = await rpc<{ notices: Notice[] }>('notice_list')
    if (mine === request) set({ notices: r.notices, error: null })
  } catch (e) {
    if (mine === request) set({ error: e instanceof ServerError && e.kind === 'unready' ? '공지사항을 준비 중이에요.' : '공지를 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.' })
  }
}

/** 지금 보이는 공지를 모두 본 것으로 표시(없어진 공지 id는 함께 정리) */
export function markNoticesSeen() {
  if (!state.notices || (!unseenCount(state.notices, state.seen) && state.seen.length === state.notices.length)) return
  const seen = state.notices.map((n) => n.id)
  set({ seen })
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen))
  } catch {
    /* 저장하지 못하면 다음에 다시 새 공지로 보일 뿐이다 */
  }
}

export function useNotices() {
  const s = useSyncExternalStore((f) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }, () => state)
  return { ...s, enabled: serverEnabled, unseen: unseenCount(s.notices ?? [], s.seen) }
}
