// 공지사항 불러오기·등록. 읽기는 로그인하지 않아도 되고, 쓰기는 서버가 관리자인지 확인한다.
import { useSyncExternalStore } from 'react'
import { callNoticeRpc, cloudEnabled } from './cloud'
import { unseenCount, validateNotice, type Notice, type NoticeDraft } from './data/notices'
import { KEY_PREFIX } from './env'

const SEEN_KEY = KEY_PREFIX + 'cloud-quest-notices-seen-v1'

interface NoticeState {
  notices: Notice[] | null
  isAdmin: boolean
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
let state: NoticeState = { notices: null, isAdmin: false, error: null, seen: typeof localStorage === 'undefined' ? [] : loadSeen() }
const listeners = new Set<() => void>()
const set = (next: Partial<NoticeState>) => {
  state = { ...state, ...next }
  listeners.forEach((f) => f())
}
let request = 0

export async function refreshNotices() {
  if (!cloudEnabled) return
  const mine = ++request
  try {
    const r = await callNoticeRpc<{ is_admin: boolean; notices: Notice[] }>('notice_list')
    if (mine === request) set({ notices: r.notices, isAdmin: r.is_admin, error: null })
  } catch (e) {
    if (mine === request) set({ isAdmin: false, error: (e as Error).message })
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

export async function saveNotice(draft: NoticeDraft, requestId: string) {
  const d = validateNotice(draft)
  await callNoticeRpc<string>('notice_save', { p_id: d.id, p_title: d.title, p_body: d.body, p_pinned: d.pinned, p_request_id: requestId })
  await refreshNotices()
}
export async function deleteNotice(id: string) {
  await callNoticeRpc<null>('notice_delete', { p_id: id })
  await refreshNotices()
}

export function useNotices() {
  const s = useSyncExternalStore((f) => {
    listeners.add(f)
    return () => listeners.delete(f)
  }, () => state)
  return { ...s, enabled: cloudEnabled, unseen: unseenCount(s.notices ?? [], s.seen) }
}
