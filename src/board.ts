// 익명 게시판 호출. 본인 확인은 이 기기의 비밀 값(boardDevice.ts)으로 서버가 한다.
import { deviceKey, ensureDeviceKey } from './boardDevice'
import { BOARD_COLOR, validatePost, validateReply, type BoardCategory, type BoardDetail, type BoardKind, type BoardList, type PostDraft } from './data/board'
import { cleanNickname } from './data/nicknames'
import { rpc, ServerError, type ServerErrorKind } from './server'

export type BoardTab = 'all' | BoardCategory

export const listBoard = (page: number, tab: BoardTab, mine: boolean, search: string) =>
  rpc<BoardList>('anon_board_list', { p_device: deviceKey(), p_offset: page * 20, p_category: tab, p_mine: mine, p_search: search.trim().slice(0, 80) })
export const getBoardPost = (id: string, offset = 0) => rpc<BoardDetail>('anon_board_get', { p_device: deviceKey(), p_post_id: id, p_offset: offset })
export function createBoardPost(draft: PostDraft, nickname: string, requestId: string) {
  const d = validatePost(draft)
  return rpc<string>('anon_board_create', {
    p_device: ensureDeviceKey(), p_request_id: requestId, p_nickname: cleanNickname(nickname), p_category: d.category, p_color: BOARD_COLOR,
    p_title: d.title, p_body: d.body, p_private: d.is_private, p_context: d.context,
  })
}
export function addBoardReply(postId: string, text: string, nickname: string, requestId: string) {
  const body = validateReply(text)
  return rpc<string>('anon_board_reply', { p_device: ensureDeviceKey(), p_request_id: requestId, p_post_id: postId, p_nickname: cleanNickname(nickname), p_body: body })
}
export const deleteMine = (kind: BoardKind, id: string) => rpc<null>('anon_board_delete', { p_device: ensureDeviceKey(), p_kind: kind, p_id: id })
export const reportBoard = (kind: BoardKind, id: string) => rpc<null>('anon_board_report', { p_device: ensureDeviceKey(), p_kind: kind, p_id: id })

const MESSAGES: Record<ServerErrorKind, string> = {
  unready: '게시판을 준비 중이에요. 조금 뒤에 다시 시도해 주세요.',
  offline: '연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
  rate_device: '짧은 시간에 많이 보냈어요. 조금 뒤에 다시 시도해 주세요.',
  rate_all: '지금은 글이 너무 많이 올라오고 있어요. 조금 뒤에 다시 시도해 주세요.',
  missing: '지워졌거나 볼 수 없는 글이에요.',
  input: '보낼 수 없는 내용이 있어요. 글자 수와 내용을 확인해 주세요.',
  nickname: '쓸 수 없는 닉네임이에요. 다른 닉네임으로 바꿔 주세요.',
  auth: '게시판을 준비 중이에요. 조금 뒤에 다시 시도해 주세요.',
  other: '처리하지 못했어요. 조금 뒤에 다시 시도해 주세요.',
}
export const boardMessage = (e: unknown) => (e instanceof ServerError ? MESSAGES[e.kind] : e instanceof Error ? e.message : MESSAGES.other)

/** 같은 내용을 다시 보내면 같은 번호를 돌려준다. 응답만 못 받은 글이 두 번 올라가지 않게 한다 */
export function requestIds() {
  let last = { content: '', id: '' }
  return (content: string) => {
    if (last.content !== content || !last.id) last = { content, id: crypto.randomUUID() }
    return last.id
  }
}

/** 쓰다 만 글. 앱을 켜 둔 동안만 기억한다(화면을 옮겨도 남고, 기기에 저장하지는 않는다). 열쇠는 붙은 정보 */
export const keptDrafts = new Map<string, PostDraft>()
