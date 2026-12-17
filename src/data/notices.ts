// 공지사항 자료형과 입력 검사(서버 제한은 supabase/notices.sql과 같다)
export interface Notice {
  id: string
  title: string
  body: string
  pinned: boolean
  created_at: string
  updated_at: string | null
}
export interface NoticeDraft {
  id: string | null
  title: string
  body: string
  pinned: boolean
}
export const NOTICE_TITLE_MAX = 80
export const NOTICE_BODY_MAX = 3000

const length = (s: string) => [...s].length
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/

export function validateNotice(d: NoticeDraft): NoticeDraft {
  const title = d.title.trim()
  const body = d.body.replace(/\r\n?/g, '\n').trim()
  if (!title || length(title) > NOTICE_TITLE_MAX || /[\n\t]/.test(title) || CONTROL.test(title)) throw new Error(`제목은 1~${NOTICE_TITLE_MAX}자로 적어 주세요.`)
  if (!body || length(body) > NOTICE_BODY_MAX || CONTROL.test(body)) throw new Error(`내용은 1~${NOTICE_BODY_MAX.toLocaleString('ko-KR')}자로 적어 주세요.`)
  return { ...d, title, body }
}

/** 아직 안 본 공지 수. seen은 이 기기에서 본 공지 id 목록 */
export const unseenCount = (notices: Notice[], seen: string[]) => notices.filter((n) => !seen.includes(n.id)).length
