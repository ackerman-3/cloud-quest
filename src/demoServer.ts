// 미리보기·검사 전용 가짜 서버 — 실제 Supabase 없이 문의·공지·운영자 페이지를 체험하기 위한 것.
// VITE_DEMO_SERVER=1 로 빌드할 때만 켜진다. 데이터는 이 브라우저의 localStorage에만 저장된다.
// 규칙은 supabase/anon-board.sql을 따라 흉내 낸 것이라, 여기서 통과해도 실제 SQL이 확인된 것은 아니다.
import type { BoardKind } from './data/board'
import { validatePost, validateReply } from './data/board'
import type { Notice } from './data/notices'
import { API_URL } from './data/server'

/** 미리보기 운영자(실제 계정 아님) */
export const DEMO_ADMIN = { username: 'sooo', password: 'demo-admin' }
/** 운영자가 아닌 미리보기 계정 */
export const DEMO_USER = { username: 'guest', password: 'demo-guest' }

interface Post { id: string; device: string; request: string; nickname: string; title: string; body: string; category: string; color: string; is_private: boolean; context: string | null; status: string; hidden: boolean; created_at: string }
interface Reply { id: string; post: string; device: string | null; request: string; nickname: string | null; is_operator: boolean; body: string; hidden: boolean; created_at: string }
interface Report { kind: BoardKind; id: string; device: string; resolved: boolean }
export interface DemoState { posts: Post[]; replies: Reply[]; reports: Report[]; events: { kind: string; device: string; at: number }[]; notices: Notice[]; blocks?: { id: string; device: string; created_at: string }[]; seq: number }

const fail = (code: string, message = code) => Object.assign(new Error(message), { code })
/** 실제 서버가 받는 색(anon-board.sql). 예전에 여러 색으로 쓴 글도 흉내 낸다 */
const COLORS = ['lemon', 'rose', 'lilac', 'mint', 'sky', 'peach']
/** anon-board.sql의 anon_board_nickname_ok에서 모양만 흉내 낸 것 */
const isNickname = (s: string) => s.length <= 12 && s.length >= 2 && /^[가-힣A-Za-z0-9]+( [가-힣A-Za-z0-9]+)*$/.test(s) && !/운영자|관리자|admin/i.test(s.replaceAll(' ', ''))
const at = (n: number) => new Date(Date.UTC(2026, 11, 23, 0, 0, n)).toISOString()

export function demoState(): DemoState {
  const post = (n: number, x: Partial<Post>): Post => ({ id: `demo-p${n}`, device: `other-${n}`, request: `r${n}`, nickname: '졸린 판다', title: '', body: '', category: 'question', color: 'lemon', is_private: false, context: null, status: 'open', hidden: false, created_at: at(n), ...x })
  return {
    seq: 100,
    posts: [
      post(1, { nickname: '용감한 펭귄', title: '비공개 예시 글', body: 'PRIVATE_DEMO 운영자만 볼 수 있는 예시예요.', category: 'question', color: 'rose', is_private: true }),
      post(2, { nickname: '씩씩한 여우', title: '오답만 모아서 보고 싶어요', body: '틀린 문제만 다시 풀 수 있으면 좋겠어요.', category: 'etc', color: 'sky' }),
      post(3, { title: '정답이 이상해요', body: '해설과 정답이 서로 달라요.', category: 'question', context: '쇼핑몰 첫 서버 · 1번 문제', status: 'answered' }),
    ],
    replies: [
      { id: 'demo-r1', post: 'demo-p3', device: 'other-9', request: 'a', nickname: '용감한 펭귄', is_operator: false, body: '저도 같은 문제에서 헷갈렸어요.', hidden: false, created_at: at(4) },
      { id: 'demo-r2', post: 'demo-p3', device: null, request: 'b', nickname: null, is_operator: true, body: '알려 주셔서 고마워요. 고쳤습니다!', hidden: false, created_at: at(5) },
    ],
    reports: [],
    events: [],
    notices: [{ id: 'demo-n1', title: '새 소식을 알려 드려요', body: '이제 새 소식을 여기에서 알려 드려요.\n\n이 글은 미리보기용 예시예요.', pinned: true, created_at: '2026-12-18T00:00:00Z', updated_at: null }],
  }
}

const LIMITS: Record<string, [number, number, number, number]> = { post: [3, 10, 60, 300], reply: [10, 50, 200, 1000], report: [10, 30, 200, 1000] }
const newest = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at)

/** 서버 함수 하나를 실행한다. s를 직접 바꾸고, 거절하면 code가 있는 오류를 던진다 */
export function demoRpc(s: DemoState, name: string, a: Record<string, unknown>, who: { admin: boolean; signedIn: boolean } = { admin: false, signedIn: false }): unknown {
  const now = Date.now()
  const id = () => `demo-${++s.seq}`
  const str = (k: string) => String(a[k] ?? '')
  const admin = () => {
    if (!who.admin) throw fail('42501')
  }
  const device = (need: boolean) => {
    const d = str('p_device')
    if (!d && !need) return null
    if (!/^[0-9a-f]{64}$/.test(d)) throw fail('22023')
    return `h:${d}`
  }
  const count = (kind: string, d: string) => {
    const of = (ms: number, mine: boolean) => s.events.filter((e) => e.kind === kind && now - e.at < ms && (!mine || e.device === d)).length
    const [m10, day, allHour, allDay] = LIMITS[kind]
    if (of(6e5, true) >= m10 || of(864e5, true) >= day) throw fail('PT429', 'rate_device')
    if (of(36e5, false) >= allHour || of(864e5, false) >= allDay) throw fail('PT429', 'rate_all')
    s.events.push({ kind, device: d, at: now })
  }
  const check = <T,>(f: () => T) => {
    try {
      return f()
    } catch {
      throw fail('22023')
    }
  }
  const reported = (kind: BoardKind, x: string, d: string | null) => !!d && s.reports.some((r) => r.kind === kind && r.id === x && r.device === d)
  const canSee = (p: Post, d: string | null) => (p.device === d || (!p.is_private && !p.hidden)) && !reported('post', p.id, d)
  const repliesOf = (p: string) => s.replies.filter((r) => r.post === p)
  const openReports = (kind: BoardKind, x: string) => s.reports.filter((r) => r.kind === kind && r.id === x && !r.resolved).length
  /** device-block.sql의 트리거 흉내: 저장하기 직전에 확인 */
  const blocks = (s.blocks ??= [])
  const stopBlocked = (d: string) => {
    if (blocks.some((b) => b.device === d)) throw fail('PT403', 'blocked')
  }
  const page = <T,>(rows: T[], n: number) => ({ posts: rows.slice(Number(a.p_offset), Number(a.p_offset) + n), has_more: rows.length > Number(a.p_offset) + n })
  const base = (p: Post) => ({ id: p.id, title: p.title, excerpt: p.body.slice(0, 110), category: p.category, color: p.color, is_private: p.is_private, status: p.status, created_at: p.created_at, nickname: p.nickname, is_hidden: p.hidden })
  const found = (p: Post) => p.title.toLowerCase().includes(str('p_search').toLowerCase()) || p.body.toLowerCase().includes(str('p_search').toLowerCase())
  const slice = <T,>(rows: T[]) => {
    const offset = Math.min(Number(a.p_offset), Math.max(0, Math.floor((rows.length - 1) / 50)) * 50)
    return { replies: rows.slice(offset, offset + 50), replies_more: rows.length > offset + 50, replies_offset: offset }
  }

  switch (name) {
    case 'notice_list':
      return { is_admin: who.admin, notices: [...s.notices].sort((x, y) => Number(y.pinned) - Number(x.pinned) || newest(x, y)) }
    case 'notice_save': {
      admin()
      if (a.p_id) s.notices = s.notices.map((n) => (n.id === a.p_id ? { ...n, title: str('p_title'), body: str('p_body'), pinned: !!a.p_pinned, updated_at: new Date(now).toISOString() } : n))
      else if (!s.notices.some((n) => n.id === a.p_request_id)) s.notices.push({ id: str('p_request_id'), title: str('p_title'), body: str('p_body'), pinned: !!a.p_pinned, created_at: new Date(now).toISOString(), updated_at: null })
      return a.p_id ?? a.p_request_id
    }
    case 'notice_delete':
      admin()
      s.notices = s.notices.filter((n) => n.id !== a.p_id)
      return null
    case 'board_meta':
      if (!who.signedIn) throw fail('42501')
      return { is_admin: who.admin }
    case 'anon_board_list': {
      const d = device(false)
      const rows = s.posts.filter((p) => canSee(p, d) && (a.p_category === 'all' || p.category === a.p_category) && (!a.p_mine || p.device === d) && found(p)).sort(newest)
      return page(rows.map((p) => ({ ...base(p), is_mine: p.device === d, reply_count: repliesOf(p.id).filter((r) => !r.hidden && !reported('reply', r.id, d)).length })), 20)
    }
    case 'anon_board_get': {
      const d = device(false)
      const p = s.posts.find((x) => x.id === a.p_post_id && canSee(x, d))
      if (!p) throw fail('P0002')
      const rows = repliesOf(p.id).filter((r) => (!r.hidden || r.device === d) && !reported('reply', r.id, d))
      return {
        post: { ...base(p), body: p.body, context: p.context, is_mine: p.device === d, reply_count: rows.length },
        ...slice(rows.map((r) => ({ id: r.id, body: r.body, created_at: r.created_at, nickname: r.nickname, is_operator: r.is_operator, is_mine: !!d && r.device === d, is_hidden: r.hidden }))),
      }
    }
    case 'anon_board_create': {
      const d = device(true)!
      if (!isNickname(str('p_nickname').trim())) throw fail('22023', 'bad_nickname')
      if (!COLORS.includes(str('p_color'))) throw fail('22023')
      const v = check(() => validatePost({ title: str('p_title'), body: str('p_body'), category: a.p_category as never, context: null }))
      const old = s.posts.find((p) => p.device === d && p.request === a.p_request_id)
      if (old) {
        if (old.title === v.title && old.body === v.body) return old.id
        throw fail('22023')
      }
      stopBlocked(d)
      count('post', d)
      const p: Post = { id: id(), device: d, request: str('p_request_id'), nickname: str('p_nickname').trim(), title: v.title, body: v.body, category: v.category, color: str('p_color'), is_private: !!a.p_private, context: (a.p_context as string) ?? null, status: 'open', hidden: false, created_at: new Date(now).toISOString() }
      s.posts.push(p)
      return p.id
    }
    case 'anon_board_reply': {
      const d = device(true)!
      if (!isNickname(str('p_nickname').trim())) throw fail('22023', 'bad_nickname')
      const body = check(() => validateReply(str('p_body')))
      const p = s.posts.find((x) => x.id === a.p_post_id && !x.hidden && (!x.is_private || x.device === d))
      if (!p) throw fail('P0002')
      const old = s.replies.find((r) => r.device === d && r.request === a.p_request_id)
      if (old) return old.id
      stopBlocked(d)
      count('reply', d)
      const r: Reply = { id: id(), post: p.id, device: d, request: str('p_request_id'), nickname: str('p_nickname').trim(), is_operator: false, body, hidden: false, created_at: new Date(now).toISOString() }
      s.replies.push(r)
      return r.id
    }
    case 'anon_board_delete':
    case 'anon_board_admin_delete': {
      const d = name === 'anon_board_delete' ? device(true) : (admin(), null)
      const rows: { id: string; device: string | null }[] = a.p_kind === 'post' ? s.posts : s.replies
      if (!rows.some((x) => x.id === a.p_id && (who.admin || x.device === d))) throw fail('P0002')
      if (a.p_kind === 'post') s.posts = s.posts.filter((p) => p.id !== a.p_id)
      s.replies = s.replies.filter((r) => (a.p_kind === 'post' ? r.post !== a.p_id : r.id !== a.p_id))
      s.reports = s.reports.filter((r) => s.posts.some((p) => p.id === r.id) || s.replies.some((x) => x.id === r.id))
      return null
    }
    case 'anon_board_report': {
      const d = device(true)!
      const kind = a.p_kind as BoardKind
      const r = kind === 'reply' ? s.replies.find((x) => x.id === a.p_id) : undefined
      const p = s.posts.find((x) => x.id === (r ? r.post : a.p_id))
      const target = kind === 'reply' ? r : p
      if (!p || !target || p.is_private || p.hidden || target.hidden || target.device === d || r?.is_operator) throw fail('P0002')
      if (reported(kind, target.id, d)) return null
      count('report', d)
      s.reports.push({ kind, id: target.id, device: d, resolved: false })
      return null
    }
    case 'anon_board_admin_list': {
      admin()
      const rows = s.posts.filter(found).sort(newest).map((p) => ({
        ...base(p),
        reply_count: repliesOf(p.id).length,
        report_count: openReports('post', p.id) + repliesOf(p.id).reduce((n, r) => n + openReports('reply', r.id), 0),
        has_hidden_reply: repliesOf(p.id).some((r) => r.hidden),
      }))
      const f = a.p_filter
      return page(rows.filter((p) => f === 'all' || (f === 'open' && p.status === 'open') || (f === 'private' && p.is_private) || (f === 'reported' && p.report_count > 0) || (f === 'hidden' && (p.is_hidden || p.has_hidden_reply))), 20)
    }
    case 'anon_board_admin_get': {
      admin()
      const p = s.posts.find((x) => x.id === a.p_post_id)
      if (!p) throw fail('P0002')
      const rows = repliesOf(p.id)
      return {
        post: { ...base(p), body: p.body, context: p.context, reply_count: rows.length, report_count: openReports('post', p.id) },
        ...slice(rows.map((r) => ({ id: r.id, body: r.body, created_at: r.created_at, nickname: r.nickname, is_operator: r.is_operator, is_hidden: r.hidden, report_count: openReports('reply', r.id) }))),
      }
    }
    case 'anon_board_admin_reply': {
      admin()
      const p = s.posts.find((x) => x.id === a.p_post_id)
      if (!p) throw fail('P0002')
      const old = s.replies.find((r) => r.is_operator && r.request === a.p_request_id)
      if (old) return old.id
      const r: Reply = { id: id(), post: p.id, device: null, request: str('p_request_id'), nickname: null, is_operator: true, body: check(() => validateReply(str('p_body'))), hidden: false, created_at: new Date(now).toISOString() }
      s.replies.push(r)
      p.status = 'answered'
      return r.id
    }
    case 'anon_board_admin_status': {
      admin()
      const p = s.posts.find((x) => x.id === a.p_post_id)
      if (!p) throw fail('P0002')
      p.status = str('p_status')
      return null
    }
    case 'anon_board_admin_hide': {
      admin()
      const x = (a.p_kind === 'post' ? s.posts : s.replies).find((y) => y.id === a.p_id)
      if (!x) throw fail('P0002')
      x.hidden = !!a.p_hidden
      for (const r of s.reports) if (r.kind === a.p_kind && r.id === a.p_id) r.resolved = true
      return null
    }
    case 'anon_board_admin_block_of': {
      admin()
      const p = s.posts.find((x) => x.id === a.p_post_id)
      return blocks.find((b) => b.device === p?.device)?.id ?? null
    }
    case 'anon_board_admin_block': {
      admin()
      const p = s.posts.find((x) => x.id === a.p_post_id)
      if (!p) throw fail('P0002')
      if (!blocks.some((b) => b.device === p.device)) blocks.push({ id: id(), device: p.device, created_at: new Date(now).toISOString() })
      return blocks.find((b) => b.device === p.device)!.id
    }
    case 'anon_board_admin_unblock':
      admin()
      s.blocks = blocks.filter((b) => b.id !== a.p_block_id)
      return null
    case 'anon_board_admin_blocks': {
      admin()
      const { posts: rows, has_more } = page([...blocks].sort(newest), 20)
      return {
        blocks: rows.map((b) => {
          const mine = s.posts.filter((p) => p.device === b.device).sort(newest)
          return { id: b.id, created_at: b.created_at, post_count: mine.length, post_id: mine[0]?.id ?? null, post_title: mine[0]?.title ?? null }
        }),
        has_more,
      }
    }
  }
  throw fail('PGRST202', name)
}

const KEY = 'cloud-quest-demo-server-v6'
const json = (status: number, body: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

async function handle(url: URL, init: RequestInit, headers: Headers): Promise<Response> {
  await new Promise((r) => setTimeout(r, 150))
  const body = typeof init.body === 'string' && init.body ? JSON.parse(init.body) : {}
  const session = (name: string) => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    return { access_token: `tok-${name}`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `ref-${name}`, user: { id: name, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } }
  }
  if (url.pathname === '/auth/v1/token') {
    const name = String(body.email ?? '').split('@')[0]
    if (body.refresh_token) return json(200, session(String(body.refresh_token).slice(4)))
    if (![DEMO_ADMIN, DEMO_USER].some((u) => u.username === name && u.password === body.password)) return json(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' })
    return json(200, session(name))
  }
  if (url.pathname === '/auth/v1/logout') return new Response(null, { status: 204 })
  const name = url.pathname.split('/rpc/')[1] ?? ''
  const user = headers.get('authorization')?.match(/^Bearer tok-(.+)$/)?.[1]
  // 미리보기에서 "준비 중"·"연결 안 됨"을 보려면 localStorage의 이 값을 unready·offline으로, 한쪽만 끊으려면 no-board·no-notice로, 차단 SQL을 실행하기 전 서버를 보려면 no-block으로 바꾼다
  const mode = localStorage.getItem('cloud-quest-demo-mode')
  if (mode === 'offline' || (mode === 'no-board' && name.startsWith('anon_board')) || (mode === 'no-notice' && name.startsWith('notice'))) throw new TypeError('Failed to fetch')
  if (mode === 'unready' && name.startsWith('anon_board')) return json(404, { code: 'PGRST202', message: 'no function' })
  if (mode === 'no-block' && /^anon_board_admin_(un)?block/.test(name)) return json(404, { code: 'PGRST202', message: 'no function' })
  let s = demoState()
  try {
    s = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? s
  } catch {
    /* 처음 상태로 */
  }
  try {
    const out = demoRpc(s, name, body, { admin: user === DEMO_ADMIN.username, signedIn: !!user })
    localStorage.setItem(KEY, JSON.stringify(s))
    return json(200, out)
  } catch (e) {
    const code = (e as { code?: string }).code ?? 'XX000'
    return json(code === 'PT429' ? 429 : 400, { code, message: (e as Error).message })
  }
}

export function installDemoServer() {
  const real = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if (!href.startsWith(API_URL)) return real(input, init)
    return handle(new URL(href), init, new Headers(init.headers))
  }
}
