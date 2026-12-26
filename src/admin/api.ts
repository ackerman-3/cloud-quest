// 운영자 로그인과 운영자 함수 호출. 이 파일은 사용자 앱에서 불러오지 않는다(scripts/test-board.ts가 확인).
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { BoardCategory, BoardKind, BoardStatus } from '../data/board'
import { validateReply } from '../data/board'
import { validateNotice, type Notice, type NoticeDraft } from '../data/notices'
import { API_KEY, API_URL } from '../data/server'
import { KEY_PREFIX } from '../env'
import { errorKind, ServerError, type ServerErrorKind } from '../server'

/** 아이디를 로그인용 이메일 형식으로 바꿀 때 쓰는 주소(supabase/functions/signup/index.ts의 EMAIL_DOMAIN과 같음) */
const USER_EMAIL_DOMAIN = 'users.cloud-quest.invalid'
/** 사용자 앱이 지우는 예전 로그인 키(cloud-quest-auth)와 다른 이름이어야 한다 */
export const ADMIN_AUTH_KEY = KEY_PREFIX + 'cloud-quest-admin-auth'

let client: SupabaseClient | null = null
const sb = () =>
  (client ??= createClient(API_URL, API_KEY, {
    auth: { storageKey: ADMIN_AUTH_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  }))

async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await sb().rpc(name, args)
  if (error) throw new ServerError(errorKind(error))
  return data as T
}

const MESSAGES: Record<ServerErrorKind, string> = {
  unready: '서버에 아직 기능이 없어요. SERVER-SETUP.md의 SQL을 실행했는지 확인해 주세요.',
  offline: '연결하지 못했어요. 인터넷 연결을 확인해 주세요.',
  rate_device: '잠시 뒤에 다시 시도해 주세요.',
  rate_all: '잠시 뒤에 다시 시도해 주세요.',
  missing: '이미 지워진 글이에요.',
  input: '글자 수와 내용을 확인해 주세요.',
  auth: '로그인이 끝났거나 운영자 권한이 없어요. 다시 로그인해 주세요.',
  blocked: '차단된 기기예요.',
  other: '처리하지 못했어요. 잠시 뒤에 다시 시도해 주세요.',
}
export const adminMessage = (e: unknown) => (e instanceof ServerError ? MESSAGES[e.kind] : e instanceof Error ? e.message : MESSAGES.other)

/** 저장된 로그인이 있고 서버가 지금도 관리자로 인정하는지 */
export async function checkAdmin(): Promise<boolean> {
  const { data } = await sb().auth.getSession()
  if (!data.session) return false
  return (await call<{ is_admin: boolean }>('board_meta')).is_admin
}
export async function signIn(username: string, password: string) {
  const { error } = await sb().auth.signInWithPassword({ email: `${username.trim().toLowerCase()}@${USER_EMAIL_DOMAIN}`, password })
  if (error) throw new Error(/invalid/i.test(error.message) ? '아이디 또는 비밀번호가 맞지 않아요.' : MESSAGES[/fetch|network/i.test(error.message) ? 'offline' : 'other'])
  let ok = false
  try {
    ok = await checkAdmin()
  } finally {
    if (!ok) await signOut()
  }
  if (!ok) throw new Error('운영자 계정이 아니에요.')
}
export const signOut = () => sb().auth.signOut({ scope: 'local' })

// ── 게시판 ──
export type AdminFilter = 'all' | 'open' | 'private' | 'reported' | 'hidden'
export interface AdminPost {
  id: string
  title: string
  excerpt: string
  category: BoardCategory
  is_private: boolean
  status: BoardStatus
  created_at: string
  nickname: string
  is_hidden: boolean
  reply_count: number
  report_count: number
  has_hidden_reply?: boolean
}
export interface AdminReply {
  id: string
  body: string
  created_at: string
  nickname: string | null
  is_operator: boolean
  is_hidden: boolean
  report_count: number
}
export interface AdminList { posts: AdminPost[]; has_more: boolean }
export interface AdminDetail { post: AdminPost & { body: string; context: string | null }; replies: AdminReply[]; replies_more: boolean; replies_offset: number }

export const listPosts = (page: number, filter: AdminFilter, search: string) => call<AdminList>('anon_board_admin_list', { p_offset: page * 20, p_filter: filter, p_search: search.trim().slice(0, 80) })
export const getPost = (id: string, offset = 0) => call<AdminDetail>('anon_board_admin_get', { p_post_id: id, p_offset: offset })
export const replyPost = (id: string, text: string, requestId: string) => call<string>('anon_board_admin_reply', { p_request_id: requestId, p_post_id: id, p_body: validateReply(text) })
export const setStatus = (id: string, status: BoardStatus) => call<null>('anon_board_admin_status', { p_post_id: id, p_status: status })
/** 숨기기·되돌리기. 쌓인 신고는 확인한 것으로 처리된다("문제 없음"도 hidden = false) */
export const setHidden = (kind: BoardKind, id: string, hidden: boolean) => call<null>('anon_board_admin_hide', { p_kind: kind, p_id: id, p_hidden: hidden })
export const removeAny = (kind: BoardKind, id: string) => call<null>('anon_board_admin_delete', { p_kind: kind, p_id: id })

// ── 차단(supabase/device-block.sql). 기기 값은 오가지 않고 문의 번호와 차단 번호만 쓴다 ──
export interface Block { id: string; created_at: string; post_count: number; post_id: string | null; post_title: string | null }
/** 서버에 차단 기능이 아직 없으면(SQL 실행 전) 이 오류가 온다 */
export const isUnready = (e: unknown) => e instanceof ServerError && e.kind === 'unready'
export const BLOCK_UNREADY = '차단 기능은 아직 준비되지 않았어요. 서버에 device-block.sql을 실행하면 쓸 수 있어요.'
export const blockOf = (postId: string) => call<string | null>('anon_board_admin_block_of', { p_post_id: postId })
export const blockDevice = (postId: string) => call<string>('anon_board_admin_block', { p_post_id: postId })
export const unblockDevice = (blockId: string) => call<null>('anon_board_admin_unblock', { p_block_id: blockId })
export const listBlocks = (page: number) => call<{ blocks: Block[]; has_more: boolean }>('anon_board_admin_blocks', { p_offset: page * 20 })

// ── 공지 ──
export const listNotices = async () => (await call<{ notices: Notice[] }>('notice_list')).notices
export function saveNotice(draft: NoticeDraft, requestId: string) {
  const d = validateNotice(draft)
  return call<string>('notice_save', { p_id: d.id, p_title: d.title, p_body: d.body, p_pinned: d.pinned, p_request_id: requestId })
}
export const deleteNotice = (id: string) => call<null>('notice_delete', { p_id: id })
