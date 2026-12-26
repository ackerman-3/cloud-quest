// 운영자 문의 자료형과 입력 검사(서버 제한은 supabase/anon-board.sql과 같다)
export const BOARD_CATEGORIES = [
  { id: 'question', label: '문제 문의', desc: '문제·정답·해설이 궁금하거나 이상할 때' },
  { id: 'bug', label: '오류 제보', desc: '앱이 안 되거나 화면이 이상할 때' },
  { id: 'etc', label: '기타', desc: '건의와 그 밖의 의견' },
] as const
/** 서버 함수가 색을 꼭 받는다. 앱은 색을 쓰지 않으므로 늘 같은 값을 보내고, 받은 색은 보지 않는다 */
export const BOARD_COLOR = 'lemon'
/** 서버가 닉네임도 꼭 받는다. 앱은 묻지 않고 늘 이 값을 보낸다(운영자 화면에 보임) */
export const BOARD_NICKNAME = '익명'
export type BoardCategory = (typeof BOARD_CATEGORIES)[number]['id']
export type BoardStatus = 'open' | 'answered'
export type BoardKind = 'post' | 'reply'
export interface BoardPost {
  id: string
  title: string
  excerpt: string
  category: BoardCategory
  /** 새 문의는 늘 true. 예전에 공개로 쓴 글만 false */
  is_private: boolean
  status: BoardStatus
  created_at: string
  nickname: string
  is_mine: boolean
  /** 운영자가 가린 글(쓴 기기에만 보임) */
  is_hidden: boolean
  reply_count: number
}
export interface BoardReply {
  id: string
  body: string
  created_at: string
  /** 운영자 답글이면 null */
  nickname: string | null
  is_operator: boolean
  is_mine: boolean
  is_hidden: boolean
}
export interface BoardList { posts: BoardPost[]; has_more: boolean }
export interface BoardDetail { post: BoardPost & { body: string; context: string | null }; replies: BoardReply[]; replies_more: boolean; replies_offset: number }
/** context는 문제 문의에서 고른 문제이고, 고르지 않았으면 null */
export interface PostDraft { title: string; body: string; category: BoardCategory; context: string | null }

export const TITLE_MAX = 80
export const BODY_MAX = 3000
export const REPLY_MAX = 1500
export const CONTEXT_MAX = 120

export const newDraft = (context: string | null = null): PostDraft => ({ title: '', body: '', category: 'question', context })
export const categoryName = (id: string) => BOARD_CATEGORIES.find((c) => c.id === id)?.label ?? '기타'
export const boardLength = (text: string) => [...text].length
export const boardDate = (date: string) => new Date(date).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
/** 목록에 쓰는 짧은 날짜(12.23, 올해가 아니면 2025.12.23) */
export const boardDay = (date: string) => {
  const d = new Date(date)
  return `${d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()}.`}${d.getMonth() + 1}.${d.getDate()}`
}
/** 문제 문의에 붙는 문제 정보. 내 문의와 운영자 페이지에 이 글자 그대로 보인다 */
export const quizContext = (projectTitle: string, quizNo: number) => `${projectTitle} · ${quizNo}번 문제`
export const designContext = (projectTitle: string) => `${projectTitle} · 구성도 설계`

const badControl = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
export function validatePost(draft: PostDraft): PostDraft {
  const title = draft.title.trim()
  const body = draft.body.trim()
  if (!title || boardLength(title) > TITLE_MAX || /[\r\n\t]/.test(title) || badControl.test(title)) throw new Error('제목은 줄바꿈 없이 1~80자로 적어 주세요.')
  if (!body || boardLength(body) > BODY_MAX || badControl.test(body)) throw new Error('내용은 1~3,000자로 적어 주세요.')
  if (!BOARD_CATEGORIES.some((c) => c.id === draft.category)) throw new Error('분류를 다시 확인해 주세요.')
  // 문제 정보는 문제 문의에만 붙인다(고른 뒤 분류를 바꿨으면 보내지 않는다)
  return { ...draft, title, body, context: draft.category === 'question' ? draft.context : null }
}
export function validateReply(text: string): string {
  const body = text.trim()
  if (!body || boardLength(body) > REPLY_MAX || badControl.test(body)) throw new Error('내용은 1~1,500자로 적어 주세요.')
  return body
}
