// 운영자 문의 호출. 본인 확인은 이 기기의 비밀 값(boardDevice.ts)으로 서버가 한다.
// 서버에는 예전 공개 글이 남아 있으므로, 내 문의와 운영자 답변이 아닌 것은 여기서 걸러 화면에 넘기지 않는다.
import { deviceKey, ensureDeviceKey } from './boardDevice'
import { BOARD_COLOR, BOARD_NICKNAME, validatePost, validateReply, type BoardDetail, type BoardKind, type BoardList, type BoardPost, type PostDraft } from './data/board'
import { rpc, ServerError, type ServerErrorKind } from './server'

/** 이 기기에서 보낸 문의 */
export async function listBoard(page: number): Promise<BoardList> {
  const list = await rpc<BoardList>('anon_board_list', { p_device: deviceKey(), p_offset: page * 20, p_category: 'all', p_mine: true, p_search: '' })
  return { ...list, posts: list.posts.filter((p) => p.is_mine) }
}
/** 내 문의 하나와 답변. 예전 공개 글에 다른 사용자가 단 답글은 뺀다(답글은 50개씩 오므로 끝까지 받은 뒤 거른다) */
export async function getBoardPost(id: string): Promise<Pick<BoardDetail, 'post' | 'replies'>> {
  const get = (offset: number) => rpc<BoardDetail>('anon_board_get', { p_device: deviceKey(), p_post_id: id, p_offset: offset })
  let part = await get(0)
  if (!part.post.is_mine) throw new ServerError('missing')
  const { post } = part
  const replies = [...part.replies]
  for (let offset = 50; part.replies_more; offset += 50) {
    part = await get(offset)
    replies.push(...part.replies)
  }
  return { post, replies: replies.filter((r) => r.is_operator || r.is_mine) }
}
/** 문의는 늘 비공개로 보낸다 */
export function createBoardPost(draft: PostDraft, requestId: string) {
  const d = validatePost(draft)
  return rpc<string>('anon_board_create', {
    p_device: ensureDeviceKey(), p_request_id: requestId, p_nickname: BOARD_NICKNAME, p_category: d.category, p_color: BOARD_COLOR,
    p_title: d.title, p_body: d.body, p_private: true, p_context: d.context,
  })
}
/** 내 문의에 이어 쓰기. 예전 공개 글에 쓰면 답글도 공개되므로 비공개 문의에만 보낸다 */
export async function addBoardReply(post: Pick<BoardPost, 'id' | 'is_private'>, text: string, requestId: string) {
  const body = validateReply(text)
  if (!post.is_private) throw new Error('예전 공개 글에는 이어 쓸 수 없어요. 새로 작성해 주세요.')
  return rpc<string>('anon_board_reply', { p_device: ensureDeviceKey(), p_request_id: requestId, p_post_id: post.id, p_nickname: BOARD_NICKNAME, p_body: body })
}
export const deleteMine = (kind: BoardKind, id: string) => rpc<null>('anon_board_delete', { p_device: ensureDeviceKey(), p_kind: kind, p_id: id })

const MESSAGES: Record<ServerErrorKind, string> = {
  unready: '아직 준비 중이에요. 조금 뒤에 다시 시도해 주세요.',
  offline: '연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
  rate_device: '짧은 시간에 많이 보냈어요. 조금 뒤에 다시 시도해 주세요.',
  rate_all: '지금은 보내는 사람이 많아요. 조금 뒤에 다시 시도해 주세요.',
  missing: '지워졌거나 볼 수 없는 내용이에요.',
  input: '보낼 수 없는 내용이 있어요. 글자 수와 내용을 확인해 주세요.',
  auth: '아직 준비 중이에요. 조금 뒤에 다시 시도해 주세요.',
  blocked: '지금은 새로 보낼 수 없어요. 받은 답변과 공지는 계속 볼 수 있어요.',
  other: '처리하지 못했어요. 조금 뒤에 다시 시도해 주세요.',
}
export const boardMessage = (e: unknown) => (e instanceof ServerError ? MESSAGES[e.kind] : e instanceof Error ? e.message : MESSAGES.other)

/** 같은 내용을 다시 보내면 같은 번호를 돌려준다. 응답만 못 받은 문의가 두 번 올라가지 않게 한다 */
export function requestIds() {
  let last = { content: '', id: '' }
  return (content: string) => {
    if (last.content !== content || !last.id) last = { content, id: crypto.randomUUID() }
    return last.id
  }
}

/** 쓰다 만 문의. 앱을 켜 둔 동안만 기억한다(화면을 옮겨도 남고, 기기에 저장하지는 않는다). 열쇠는 붙은 정보 */
export const keptDrafts = new Map<string, PostDraft>()
