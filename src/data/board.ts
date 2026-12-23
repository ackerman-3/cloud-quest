// 익명 게시판 자료형과 입력 검사(서버 제한은 supabase/anon-board.sql과 같다)
export const BOARD_CATEGORIES = [
  { id: 'question', label: '문제 문의', desc: '문제·정답·해설이 궁금하거나 이상할 때' },
  { id: 'bug', label: '오류 제보', desc: '앱이 안 되거나 화면이 이상할 때' },
  { id: 'etc', label: '기타', desc: '건의와 그 밖의 의견' },
] as const
export const NOTE_COLORS = [
  { id: 'lemon', label: '노랑' }, { id: 'rose', label: '분홍' },
  { id: 'lilac', label: '보라' }, { id: 'mint', label: '초록' },
  { id: 'sky', label: '하늘' }, { id: 'peach', label: '살구' },
] as const
export type BoardCategory = (typeof BOARD_CATEGORIES)[number]['id']
export type NoteColor = (typeof NOTE_COLORS)[number]['id']
export type BoardStatus = 'open' | 'answered'
export type BoardKind = 'post' | 'reply'
export interface BoardPost {
  id: string
  title: string
  excerpt: string
  category: BoardCategory
  color: NoteColor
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
/** 처음에는 공개(is_private = false). context는 문제 해설에서 온 문제 문의에만 있다 */
export interface PostDraft { title: string; body: string; category: BoardCategory; color: NoteColor; is_private: boolean; context: string | null }

export const TITLE_MAX = 80
export const BODY_MAX = 3000
export const REPLY_MAX = 1500
export const CONTEXT_MAX = 120

export const newDraft = (context: string | null = null): PostDraft => ({ title: '', body: '', category: 'question', color: 'lemon', is_private: false, context })
export const categoryName = (id: string) => BOARD_CATEGORIES.find((c) => c.id === id)?.label ?? '기타'
export const boardLength = (text: string) => [...text].length
export const boardDate = (date: string) => new Date(date).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
/** 해설에서 연 문제 문의에 자동으로 붙는 글 */
export const quizContext = (projectTitle: string, quizNo: number) => `${projectTitle} · ${quizNo}번 문제`

const badControl = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/
export function validatePost(draft: PostDraft): PostDraft {
  const title = draft.title.trim()
  const body = draft.body.trim()
  if (!title || boardLength(title) > TITLE_MAX || /[\r\n\t]/.test(title) || badControl.test(title)) throw new Error('제목은 줄바꿈 없이 1~80자로 적어 주세요.')
  if (!body || boardLength(body) > BODY_MAX || badControl.test(body)) throw new Error('내용은 1~3,000자로 적어 주세요.')
  if (!BOARD_CATEGORIES.some((c) => c.id === draft.category) || !NOTE_COLORS.some((c) => c.id === draft.color) || typeof draft.is_private !== 'boolean') throw new Error('글 설정을 다시 확인해 주세요.')
  return { ...draft, title, body }
}
export function validateReply(text: string): string {
  const body = text.trim()
  if (!body || boardLength(body) > REPLY_MAX || badControl.test(body)) throw new Error('답글은 1~1,500자로 적어 주세요.')
  return body
}
