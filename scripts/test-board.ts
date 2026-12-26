// 운영자 문의·공지·운영자 페이지 검사(입력, 가짜 서버의 권한, SQL 구성, 사용자 앱에 로그인 코드가 없는지)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unseenCount, validateNotice } from '../src/data/notices'
import { BOARD_CATEGORIES, BOARD_NICKNAME, boardLength, CONTEXT_MAX, designContext, newDraft, quizContext, validatePost, validateReply, type PostDraft } from '../src/data/board'
import { PROJECTS } from '../src/data/projects'
import { demoRpc, demoState } from '../src/demoServer'
import { errorKind, ServerError } from '../src/server'
import { addBoardReply, boardMessage, createBoardPost, getBoardPost, listBoard } from '../src/board'
import { DEVICE_KEY } from '../src/boardDevice'
import { findProjects, problemProjects } from '../src/problems'
import { emptyProgress, matesOf, type Progress } from '../src/store'

const read = (f: string) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')

// ── 입력 ──
const valid: PostDraft = { title: '새 기능 문의', body: '보고 싶은 기능이 있어요.\n두 번째 줄', category: 'etc', context: null }
assert.deepEqual(validatePost({ ...valid, title: '  새 기능 문의  ' }), valid)
for (const title of ['', ' '.repeat(8), '가'.repeat(81), '제목\n줄바꿈', '\u0000']) assert.throws(() => validatePost({ ...valid, title }))
for (const body of ['', '\n\t  ', '가'.repeat(3001), '본문\u0000']) assert.throws(() => validatePost({ ...valid, body }))
assert.doesNotThrow(() => validatePost({ ...valid, title: '가'.repeat(80), body: '가'.repeat(3000) }))
assert.equal(boardLength('가😀'), 2)
assert.throws(() => validatePost({ ...valid, category: 'admin' as PostDraft['category'] }))
assert.equal(validateReply('  답글\n입니다  '), '답글\n입니다')
for (const bad of [' \n\t', '가'.repeat(1501)]) assert.throws(() => validateReply(bad))
assert.equal(validateReply('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>')
assert.deepEqual([newDraft().category, newDraft('x').category], ['question', 'question'], '해설에서 열면 문제 문의')
assert.deepEqual(BOARD_CATEGORIES.map((c) => [c.id, c.label]), [['question', '문제 문의'], ['bug', '오류 제보'], ['etc', '기타']])
for (const p of PROJECTS) assert.ok(boardLength(quizContext(p.title, 99)) <= CONTEXT_MAX, p.title)
console.log('OK 문의·이어 쓰기 입력, 자동 첨부 길이')

// ── 문제 고르기: 해설에서 보내는 것과 같은 형식, 잠긴 프로젝트와 풀기 전 문제는 숨김, 다른 분류에는 붙이지 않음 ──
{
  const done = (ids: string[]): Progress => ({ ...emptyProgress(), completions: ids.map((projectId, i) => ({ projectId, date: '2026-12-01', ts: i + 1, stars: 3, peeked: false, counted: true, review: false })) })
  const pick = (p: Progress, open: string | null = null) => problemProjects(p, matesOf(p), open)
  const lv = (n: number) => PROJECTS.filter((x) => x.level === n).map((x) => x.id)
  const secrets = (list: ReturnType<typeof pick>, id: string) => {
    const text = JSON.stringify(list)
    const src = PROJECTS.find((x) => x.id === id)!
    return src.steps.flatMap((s) => (s.t === 'quiz' ? [s.quiz.prompt, s.quiz.explain, s.quiz.hint, ...s.quiz.options.flatMap((o) => [o.text, o.why])] : [])).concat(src.summary).filter((t) => t && text.includes(JSON.stringify(t).slice(1, -1)))
  }

  const fresh = pick(emptyProgress())
  assert.deepEqual(fresh.map((x) => x.id), lv(1), '처음에는 쉬움만')
  for (const x of PROJECTS) assert.deepEqual(secrets(fresh, x.id), [], `${x.id}: 풀기 전에 내용이 보임`)
  assert.ok(fresh.every((x) => x.items.every((i) => i.prompt === null)))
  assert.deepEqual(findProjects(fresh, PROJECTS.find((x) => x.level === 3)!.title, 0), [], '잠긴 프로젝트는 검색에도 없음')

  const all = pick(done(PROJECTS.map((x) => x.id)))
  assert.equal(all.length, PROJECTS.length)
  const seen = new Set<string>()
  for (const x of all) {
    const src = PROJECTS.find((q) => q.id === x.id)!
    const quizzes = src.steps.filter((s) => s.t === 'quiz')
    // Play.tsx가 해설에서 보내는 번호(그 단계까지의 퀴즈 수)와 같아야 한다
    assert.deepEqual(x.items.map((i) => i.context), [...quizzes.map((q) => quizContext(src.title, src.steps.slice(0, src.steps.indexOf(q) + 1).filter((s) => s.t === 'quiz').length)), designContext(src.title)])
    assert.ok(x.items.slice(0, -1).every((i) => i.prompt && !/[{}]/.test(i.prompt)), `${x.id}: 완료하면 질문이 보이고 이름이 채워짐`)
    for (const s of quizzes) for (const t of [s.quiz.explain, s.quiz.hint]) assert.ok(!JSON.stringify(x).includes(JSON.stringify(t).slice(1, -1)), `${x.id}: 해설은 담지 않음`)
    for (const i of x.items) {
      assert.ok(!seen.has(i.context) && boardLength(i.context) <= CONTEXT_MAX && !/[\u0000-\u001f\u007f]/.test(i.context), i.context)
      seen.add(i.context)
    }
  }

  const some = pick(done([lv(1)[2], lv(1)[0]]), lv(1)[4])
  assert.deepEqual(some.slice(0, 3).map((x) => x.id), [lv(1)[4], lv(1)[0], lv(1)[2]], '진행 중, 최근에 푼 것 순서')
  assert.deepEqual(some.slice(0, 3).map((x) => x.items[0].prompt !== null), [false, true, true], '진행 중이어도 완료 전이면 내용은 숨김')
  assert.deepEqual(findProjects(all, ' 꽃 집온라인', 0).map((x) => x.id), ['flower-shop'])
  assert.ok(findProjects(all, '', 3).every((x) => x.level === 3) && findProjects(all, '', 3).length === lv(3).length)

  const context = quizContext('꽃집 온라인 주문 페이지', 1)
  assert.equal(context, '꽃집 온라인 주문 페이지 · 1번 문제')
  assert.equal(designContext('꽃집 온라인 주문 페이지'), '꽃집 온라인 주문 페이지 · 구성도 설계')
  assert.deepEqual((['question', 'bug', 'etc'] as const).map((category) => validatePost({ ...valid, category, context }).context), [context, null, null], '문제 문의에만 붙음')
  assert.equal(validatePost({ ...valid, category: 'question' }).context, null, '안 골라도 보낼 수 있음')
  console.log('OK 문제 고르기: 형식, 숨김, 순서, 검색')
}

// ── 보내는 것은 모두 비공개, 받는 것은 내 문의와 운영자 답변만 ──
{
  const g = globalThis as unknown as { localStorage: unknown; fetch: unknown }
  const old = { localStorage: g.localStorage, fetch: g.fetch }
  const [me, other] = ['1'.repeat(64), '2'.repeat(64)]
  const kept = new Map([[DEVICE_KEY, me]])
  g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }
  const s = demoState()
  const sent: [string, Record<string, unknown>][] = []
  // 지금 서버처럼 공개 글을 누구에게나 주는 가짜 서버. 예전 앱에서 쓰던 공개 글도 있다
  g.fetch = async (url: string, init: RequestInit) => {
    const name = url.split('/rpc/')[1]
    const body = JSON.parse(String(init.body))
    sent.push([name, body])
    s.events = []
    return new Response(JSON.stringify(demoRpc(s, name, body)), { headers: { 'content-type': 'application/json' } })
  }
  const oldApp = (d: string, title: string) => demoRpc(s, 'anon_board_create', { p_device: d, p_request_id: title, p_nickname: '졸린 판다', p_category: 'etc', p_color: 'sky', p_title: title, p_body: title, p_private: false, p_context: null }) as string
  const answer = (d: string, post: string, i: number) => {
    s.events = []
    demoRpc(s, 'anon_board_reply', { p_device: d, p_request_id: `${d}${i}`, p_post_id: post, p_nickname: '다른 사람', p_body: `OTHER_${i}` })
  }
  try {
    // 보내기: 분류마다, 예전 화면에서 공개로 고르고 색과 함께 남아 있던 초안도
    const ids: string[] = []
    for (const [i, c] of BOARD_CATEGORIES.entries()) ids.push(await createBoardPost({ ...valid, category: c.id }, `n${i}`))
    ids.push(await createBoardPost({ ...valid, is_private: false, color: 'rose' } as PostDraft, 'n9'))
    const creates = sent.map(([, x]) => x)
    assert.equal(creates.length, 4)
    for (const x of creates) assert.deepEqual([x.p_private, x.p_color, x.p_nickname], [true, 'lemon', BOARD_NICKNAME], '늘 비공개, 정해진 색과 이름')
    assert.ok(s.posts.filter((p) => ids.includes(p.id)).every((p) => p.is_private))
    await addBoardReply({ id: ids[0], is_private: true }, '덧붙여요', 'r1')
    assert.deepEqual([sent.at(-1)![0], sent.at(-1)![1].p_nickname], ['anon_board_reply', BOARD_NICKNAME])

    // 예전 공개 글: 내 것은 보이고, 다른 사용자의 답글은 여러 쪽이어도 모두 빠지며, 이어 쓰기는 보내기 전에 막힌다
    const mine = oldApp(me, 'MY_OLD')
    const theirs = oldApp(other, 'OTHER_POST')
    for (let i = 0; i < 120; i++) answer(other, mine, i)
    demoRpc(s, 'anon_board_admin_reply', { p_request_id: 'op', p_post_id: mine, p_body: 'OPERATOR_ANSWER' }, { admin: true, signedIn: true })
    const n = sent.length
    await assert.rejects(addBoardReply({ id: mine, is_private: false }, '공개 글에 이어 쓰기', 'r2'), /새로 작성/)
    assert.equal(sent.length, n, '공개 글에는 아무것도 보내지 않음')
    const list = await listBoard(0)
    assert.deepEqual(list.posts.map((p) => p.id).sort(), [...ids, mine].sort(), '내 문의만')
    const detail = await getBoardPost(mine)
    assert.deepEqual(detail.replies.map((r) => r.body), ['OPERATOR_ANSWER'], '운영자 답변만')
    assert.ok(!JSON.stringify([list, detail]).includes('OTHER_'))
    await assert.rejects(getBoardPost(theirs), (e: Error) => e.message === 'missing', '남의 공개 글은 열 수 없음')
    kept.clear()
    assert.deepEqual((await listBoard(0)).posts, [], '보낸 적 없는 기기에는 아무 글도 없음')
    assert.ok(sent.every(([name, x]) => (name === 'anon_board_list' ? x.p_mine === true : name !== 'anon_board_report')))
  } finally {
    Object.assign(g, old)
  }
  for (const f of ['src/components/InquiryBoard.tsx', 'src/components/DataCard.tsx', 'src/components/Home.tsx', 'src/components/Notices.tsx', 'src/board.ts']) assert.ok(!/홈의 문의|내 문의(?!와)|새 문의를/.test(read(f).replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), `${f}: 옛 안내가 남음`)
  // 서버로 보내는 곳은 board.ts 하나
  assert.equal((read('src/board.ts').match(/p_private/g) ?? []).length, 1)
  assert.ok(read('src/board.ts').includes('p_private: true'))
  assert.ok(!('color' in newDraft()) && !('is_private' in newDraft()))
  assert.match(read('supabase/anon-board.sql'), /color in \('lemon'/, '서버가 받는 색')
  for (const f of ['src/components/InquiryBoard.tsx', 'src/admin/AdminPosts.tsx']) assert.ok(!/메모|note-|\.color/.test(read(f)), `${f}: 메모지 모양과 말이 남음`)
  assert.ok(!/게시판|닉네임|nickname|신고(?! 및 피드백)|비공개/.test(read('src/components/InquiryBoard.tsx')), '게시판 때의 말이 화면에 남음')
  console.log('OK 보내는 문의는 모두 비공개, 화면에는 내 문의와 운영자 답변만')
}

// ── 가짜 서버로 권한 확인 ──
{
  const s = demoState()
  const [A, B, C] = ['a', 'b', 'c'].map((x) => x.repeat(64))
  const admin = { admin: true, signedIn: true }
  let n = 0
  const create = (d: string, x: object = {}) => demoRpc(s, 'anon_board_create', { p_device: d, p_request_id: `q${++n}`, p_nickname: '졸린 판다', p_category: 'question', p_color: 'sky', p_title: '제목', p_body: '본문', p_private: false, p_context: null, ...x }) as string
  const list = (d: string, x: object = {}) => (demoRpc(s, 'anon_board_list', { p_device: d, p_offset: 0, p_category: 'all', p_mine: false, p_search: '', ...x }) as { posts: { id: string; is_mine: boolean }[] }).posts
  const get = (d: string, id: string) => demoRpc(s, 'anon_board_get', { p_device: d, p_post_id: id, p_offset: 0 }) as { post: { is_mine: boolean }; replies: { id: string; is_operator: boolean; nickname: string | null }[] }
  const reply = (d: string, id: string, x: object = {}) => demoRpc(s, 'anon_board_reply', { p_device: d, p_request_id: `q${++n}`, p_post_id: id, p_nickname: '졸린 판다', p_body: '답글', ...x }) as string
  const act = (name: string, d: string, kind: string, id: string) => demoRpc(s, 'anon_board_' + name, { p_device: d, p_kind: kind, p_id: id })
  const code = (c: string) => (e: unknown) => (e as { code: string }).code === c

  const secret = create(A, { p_private: true, p_title: 'SECRET_T', p_body: 'SECRET_B' })
  const open = create(A, { p_request_id: 'same' })
  assert.equal(create(A, { p_request_id: 'same' }), open, '같은 요청은 한 번만 등록')
  for (const who of [B, '']) {
    assert.ok(!JSON.stringify([list(who), list(who, { p_search: 'SECRET' }), list(who, { p_mine: true })]).includes('SECRET'), '비공개 글은 목록·검색에 없음')
    assert.throws(() => get(who, secret), code('P0002'))
  }
  assert.throws(() => reply(B, secret), code('P0002'))
  assert.throws(() => act('report', B, 'post', secret), code('P0002'))
  assert.ok(get(A, secret).post.is_mine)
  assert.deepEqual(list(A, { p_mine: true }).map((p) => p.id).sort(), [secret, open].sort())
  assert.throws(() => create(B, { p_nickname: '운 영 자' }), code('22023'))
  assert.throws(() => reply(B, open, { p_nickname: 'ADMIN' }), code('22023'))
  for (const c of ['inquiry', 'idea', 'mine']) assert.throws(() => create(B, { p_category: c }), code('22023'), '예전 분류 값은 받지 않음')
  assert.deepEqual([list(A, { p_mine: true, p_category: 'question' }).length, list(A, { p_mine: true, p_category: 'bug' }).length], [2, 0], '내 글과 분류를 함께 고름')
  assert.throws(() => create('short'), code('22023'))

  const r = reply(B, open)
  assert.throws(() => act('delete', C, 'reply', r), code('P0002'), '남의 답글 삭제 불가')
  assert.throws(() => act('delete', B, 'post', open), code('P0002'), '남의 글 삭제 불가')
  act('report', C, 'reply', r)
  act('report', C, 'reply', r)
  assert.equal(s.reports.length, 1, '같은 기기 신고는 한 번')
  assert.equal(get(C, open).replies.length, 0, '신고한 기기에서 바로 가림')
  assert.equal(get(A, open).replies.length, 1, '다른 기기에는 그대로')
  act('report', C, 'post', open)
  assert.ok(!list(C).some((p) => p.id === open) && list(B).some((p) => p.id === open))

  const noAdmin: [string, object][] = [
    ['admin_list', { p_offset: 0, p_filter: 'all', p_search: '' }], ['admin_get', { p_post_id: secret, p_offset: 0 }], ['admin_reply', { p_request_id: 'z', p_post_id: open, p_body: '사칭' }],
    ['admin_status', { p_post_id: open, p_status: 'answered' }], ['admin_hide', { p_kind: 'post', p_id: open, p_hidden: true }], ['admin_delete', { p_kind: 'post', p_id: open }],
  ]
  for (const who of [{ admin: false, signedIn: false }, { admin: false, signedIn: true }]) {
    for (const [name, a] of noAdmin) assert.throws(() => demoRpc(s, 'anon_board_' + name, a as Record<string, unknown>, who), code('42501'), name)
    for (const name of ['notice_save', 'notice_delete']) assert.throws(() => demoRpc(s, name, { p_id: 'demo-n1' }, who), code('42501'), name)
  }
  const adm = (name: string, a: Record<string, unknown>) => demoRpc(s, 'anon_board_admin_' + name, a, admin)
  const ids = (f: string) => (adm('list', { p_offset: 0, p_filter: f, p_search: '' }) as { posts: { id: string }[] }).posts.map((p) => p.id)
  assert.ok(ids('private').includes(secret) && ids('all').includes(secret))
  assert.deepEqual(ids('reported'), [open])
  adm('reply', { p_request_id: 'op', p_post_id: open, p_body: '고쳤어요' })
  assert.deepEqual(get(A, open).replies.map((x) => [x.is_operator, x.nickname]), [[false, '졸린 판다'], [true, null]])
  adm('hide', { p_kind: 'post', p_id: open, p_hidden: true })
  assert.deepEqual([ids('reported').includes(open), ids('hidden')], [true, [open]], '답글 신고는 따로 남음')
  assert.throws(() => get(B, open), code('P0002'))
  assert.ok(get(A, open), '가린 글도 쓴 기기에는 보임')
  assert.throws(() => reply(A, open), code('P0002'))
  adm('hide', { p_kind: 'post', p_id: open, p_hidden: false })
  assert.ok(get(B, open))
  assert.ok(![A, B, C].some((d) => JSON.stringify([list(A), get(A, open), ids('all'), adm('get', { p_post_id: open, p_offset: 0 })]).includes(d)), '응답에 기기 값 없음')
  act('delete', A, 'post', open)
  assert.ok(!s.replies.some((x) => x.id === r))

  create(A)
  assert.throws(() => create(A), code('PT429'), '한 기기는 10분에 3개')
  assert.throws(() => { for (let i = 0; i < 61; i++) create(i.toString(16).padStart(64, '0')) }, (e: Error) => e.message === 'rate_all', '기기를 바꿔 가며 써도 전체 제한에 걸림')
  assert.deepEqual([errorKind({ code: 'PT429', message: 'rate_all' }), errorKind({ code: 'PGRST202', message: '' }), errorKind({ code: 'P0002', message: '' }), errorKind({ code: '22023', message: 'bad_nickname' })], ['rate_all', 'unready', 'missing', 'input'])
  console.log('OK 가짜 서버: 비공개·본인 삭제·신고·운영자 권한·횟수 제한(실제 SQL 실행 검사는 아님)')
}

// ── 문의 차단: 가짜 서버와 SQL 구성 ──
{
  const s = demoState()
  const [A, B] = ['a', 'b'].map((x) => x.repeat(64))
  const admin = { admin: true, signedIn: true }
  let n = 0
  const create = (d: string, request = `k${++n}`) => demoRpc(s, 'anon_board_create', { p_device: d, p_request_id: request, p_nickname: BOARD_NICKNAME, p_category: 'etc', p_color: 'lemon', p_title: '제목', p_body: '본문', p_private: true, p_context: null }) as string
  const reply = (d: string, id: string) => demoRpc(s, 'anon_board_reply', { p_device: d, p_request_id: `k${++n}`, p_post_id: id, p_nickname: BOARD_NICKNAME, p_body: '이어 씀' })
  const adm = (name: string, a: Record<string, unknown>, who = admin) => demoRpc(s, 'anon_board_admin_' + name, a, who)
  const blocked = (e: unknown) => errorKind(e as { code: string }) === 'blocked'
  const mine = create(A, 'first')
  const other = create(B)
  for (const who of [{ admin: false, signedIn: false }, { admin: false, signedIn: true }])
    for (const [name, a] of [['block', { p_post_id: mine }], ['unblock', { p_block_id: 'x' }], ['block_of', { p_post_id: mine }], ['blocks', { p_offset: 0 }]] as const) assert.throws(() => adm(name, a, who), (e: unknown) => (e as { code: string }).code === '42501', name)
  assert.equal(adm('block_of', { p_post_id: mine }), null)
  const id = adm('block', { p_post_id: mine })
  assert.deepEqual([adm('block', { p_post_id: mine }), adm('block_of', { p_post_id: mine }), adm('block_of', { p_post_id: other })], [id, id, null], '두 번 차단해도 하나, 다른 기기는 그대로')
  assert.throws(() => create(A), blocked)
  assert.throws(() => reply(A, mine), blocked)
  assert.equal(create(A, 'first'), mine, '이미 받은 문의를 다시 보내면 예전 번호')
  assert.ok(demoRpc(s, 'anon_board_get', { p_device: A, p_post_id: mine, p_offset: 0 }), '보낸 문의와 답변은 계속 봄')
  reply(B, other)
  assert.ok(!/[0-9a-f]{64}|device|hash/.test(JSON.stringify(adm('blocks', { p_offset: 0 }))), '목록에 기기 값 없음')
  adm('unblock', { p_block_id: id })
  assert.ok(create(A))
  assert.ok(!boardMessage(new ServerError('blocked')).includes('차단'), '사용자 안내는 부드럽게')
  assert.notEqual(boardMessage(new ServerError('blocked')), boardMessage(new ServerError('other')))

  const text = (f: string) => read(`supabase/${f}.sql`).replace(/\r\n/g, '\n').replace(/--.*/g, '')
  const [sql, undo] = [text('device-block'), text('device-block-undo')]
  const names = [...sql.matchAll(/create or replace function public\.(\w+)/g)].map((m) => m[1])
  assert.equal(names.length, 5)
  const older = ['board', 'board-replies', 'notices', 'anon-board', 'private-inquiry', 'old-board-close', 'schema'].map(text).join('\n')
  for (const x of [...names, 'anon_board_blocks', 'anon_board_posts_block', 'anon_board_replies_block']) assert.ok(!new RegExp(`\\b${x}\\b`).test(older), `${x}: 이미 있는 이름을 바꿈`)
  for (const f of sql.split(/(?=create or replace function )/).slice(1)) {
    const name = f.match(/public\.(\w+)/)![1]
    assert.ok(f.includes("set search_path = ''"), name)
    if (name.includes('_admin_')) assert.match(f, /begin\s+if not public\.board_is_admin\(\) then raise exception 'admin only' using errcode = '42501'/, `${name}: 맨 먼저 관리자 확인`)
    assert.ok(undo.includes(`public.${name}(`), `${name}: 되돌리기에 있음`)
  }
  assert.ok(sql.includes('alter table public.anon_board_blocks enable row level security;') && sql.includes('revoke all on public.anon_board_blocks from public, anon, authenticated;'))
  assert.equal((sql.match(/\bgrant /g) ?? []).length, 1)
  assert.ok(/grant execute on function [^;]*to authenticated;/.test(sql) && !/grant[^;]*block_check/.test(sql))
  assert.deepEqual([...sql.matchAll(/\b(?:insert into|delete from|update|truncate|drop \w+) (public\.\w+)/g)].map((m) => m[1]), ['public.anon_board_blocks', 'public.anon_board_blocks'], '차단 목록만 고침')
  assert.ok(!/drop table|delete|truncate|update /.test(undo), '되돌려도 표와 글은 남음')
  const api = read('src/admin/api.ts')
  for (const x of names.filter((y) => y.includes('_admin_'))) assert.ok(api.includes(`'${x}'`), x)
  console.log('OK 문의 차단: 가짜 서버와 SQL 구성(파일만 읽고 서버에는 접속하지 않음)')
}

// ── 새 SQL 구성 ──
{
  const sql = read('supabase/anon-board.sql')
  const code = sql.replace(/--.*/g, '')
  const rule = code.slice(code.indexOf('function public.anon_board_nickname_ok'), code.indexOf('function public.anon_board_lock'))
  const [shape, blocked] = [...rule.matchAll(/~ '([^']+)'/g)].map((m) => new RegExp(m[1]))
  assert.ok(shape.test(BOARD_NICKNAME) && !blocked.test(BOARD_NICKNAME), '앱이 보내는 이름을 서버가 받음')
  assert.ok(rule.includes('between 2 and 12') && (code.match(/not public\.anon_board_nickname_ok\(v_nick\)/g) ?? []).length === 2, '글과 답글 모두 서버가 확인')
  assert.ok(code.includes(`category in (${BOARD_CATEGORIES.map((c) => `'${c.id}'`).join(', ')})`) && code.includes(`('all', ${BOARD_CATEGORIES.map((c) => `'${c.id}'`).join(', ')})`), '분류 값이 앱과 SQL에서 같음')
  const fns = code.split(/(?=create or replace function )/).slice(1)
  assert.equal(fns.length, 16)
  for (const f of fns) {
    const name = f.match(/public\.(\w+)/)![1]
    assert.ok(name.startsWith('anon_board_'))
    assert.ok(f.includes("set search_path = ''"), name)
    if (name.includes('_admin_')) assert.match(f, /begin\s+if not public\.board_is_admin\(\) then raise exception 'admin only' using errcode = '42501'/, `${name}: 맨 먼저 관리자 확인`)
  }
  const grants = [...code.matchAll(/grant execute on function([\s\S]*?)to (\w+);/g)].map((m) => [m[2], [...m[1].matchAll(/public\.(\w+)/g)].map((x) => x[1])] as const)
  assert.deepEqual(grants.map((g) => g[0]), ['anon', 'authenticated'])
  assert.ok(grants[0][1].length === 6 && grants[0][1].every((x) => !x.includes('admin')))
  assert.ok(grants[1][1].length === 6 && grants[1][1].every((x) => x.includes('_admin_')))
  assert.equal((code.match(/grant /g) ?? []).length, 2, '표 권한은 하나도 주지 않음')
  for (const t of ['posts', 'replies', 'reports', 'events']) assert.ok(code.includes(`alter table public.anon_board_${t} enable row level security;`), t)
  assert.ok(code.includes('revoke all on sequence public.anon_board_events_id_seq from public, anon, authenticated;'), '번호표도 막음')
  assert.ok(!/\b(drop|truncate)\b/i.test(code), '지우는 문장 없음')
  for (const m of code.matchAll(/\b(?:insert into|update|delete from|alter table|create table if not exists) (public\.\w+)/g)) assert.ok(m[1].startsWith('public.anon_board_'), `예전 표를 건드림: ${m[1]}`)
  assert.ok(!/service_role|sb_secret/.test(sql))
  console.log('OK 새 SQL 구성: 새 표만 다룸·고정 search_path·관리자 확인·실행 권한')
}

// ── 서버에서도 막는 SQL과 되돌리기 ──
{
  const fns = (f: string) => new Map([...read(f).replace(/\r\n/g, '\n').matchAll(/create or replace function public\.(\w+)\([\s\S]*?\n\$\$;\n/g)].map((m) => [m[1], m[0]]))
  const [base, next, undo] = ['anon-board', 'private-inquiry', 'private-inquiry-undo'].map((f) => fns(`supabase/${f}.sql`))
  const names = ['anon_board_list', 'anon_board_get', 'anon_board_create', 'anon_board_reply']
  assert.deepEqual([[...next.keys()], [...undo.keys()]], [names, names])
  for (const n of names) {
    assert.equal(undo.get(n), base.get(n), `${n}: 되돌리면 원래와 같음`)
    assert.equal(next.get(n)!.split(' as $$')[0], base.get(n)!.split(' as $$')[0], `${n}: 이름과 받는 값이 같아야 예전 앱도 동작함`)
    assert.ok(!/is_private\b(?!,)/.test(next.get(n)!.replace(/--.*/g, '').replace(/'is_private', v_post\.is_private/, '')), `${n}: 공개 글을 따로 다루는 조건이 남음`)
  }
  for (const f of ['private-inquiry', 'private-inquiry-undo']) {
    const outside = [...fns(`supabase/${f}.sql`).values()].reduce((t, x) => t.replace(x, ''), read(`supabase/${f}.sql`).replace(/\r\n/g, '\n')).replace(/--.*/g, '')
    assert.ok(!/\b(drop|truncate|delete|update|insert|alter)\b/i.test(outside), `${f}: 표나 글을 건드림`)
  }
  console.log('OK 운영자 문의 SQL 구성(파일만 읽고 서버에는 접속하지 않음)')

  // 옛 게시판 닫기: 지금 쓰는 함수는 남기고, 닫는 것과 되돌리는 것이 같은 목록이어야 한다
  const bare = (f: string) => read(f).replace(/--.*/g, '')
  const called = (f: string) => [...new Set([...bare(f).matchAll(/public\.(board_\w+)\(/g)].map((m) => m[1]).filter((n) => n !== 'board_is_admin'))].sort()
  const oldFns = [...new Set(['board', 'board-replies'].flatMap((f) => [...bare(`supabase/${f}.sql`).matchAll(/create or replace function public\.(board_\w+)/g)].map((m) => m[1])))]
  const kept = ['board_comment_visible', 'board_is_admin', 'board_meta']
  const closed = called('supabase/old-board-close.sql')
  assert.deepEqual([...closed, ...kept].sort(), oldFns.sort(), '옛 함수마다 닫을지 남길지 정해져 있음')
  assert.deepEqual(called('supabase/old-board-close-undo.sql'), closed)
  assert.ok(read('src/admin/api.ts').includes("'board_meta'"), '운영자 로그인이 쓰는 옛 함수')
  for (const f of ['src/admin/api.ts', 'src/board.ts', 'src/notices.ts']) for (const n of closed) assert.ok(!read(f).includes(`'${n}'`), `${f}: 닫을 함수 ${n}을 씀`)
  for (const f of ['old-board-close', 'old-board-close-undo', 'old-board-check']) assert.ok(!/\b(drop (?!policy)|truncate|delete from|update |insert into|alter )/i.test(bare(`supabase/${f}.sql`)), `${f}: 표나 글을 건드림`)
  console.log('OK 옛 게시판 닫기 SQL 구성(파일만 읽고 서버에는 접속하지 않음)')

  // 예전 로그인 기능 닫기: 닫는 것과 여는 것이 같아야 되돌렸을 때 처음과 같다. 지금 쓰는 함수는 건드리지 않는다
  const login = (f: string) => bare(`supabase/${f}.sql`).replace(/\r\n/g, '\n')
  const [shut, reopen] = [login('old-login-close'), login('old-login-close-undo')]
  const expected = [...shut.matchAll(/^ {4}'((?:table|column|function) [^']+)',?$/gm)].map((m) => m[1]).sort()
  const opened: string[] = []
  for (const [, what, targets, roles] of reopen.matchAll(/grant ([\s\S]*?) on (?:function\s)?([\s\S]*?)\s+to ([\w, ]+);/g))
    for (const role of roles.split(', '))
      for (const [, name, args] of targets.matchAll(/public\.(\w+)(\([^)]*\))?/g))
        if (what === 'execute') opened.push(`function ${name}${args.replace('timestamptz', 'timestamp with time zone')} ${role} EXECUTE`)
        else for (const [, verb, cols] of what.matchAll(/(\w+)(?: \(([^)]*)\))?(?:, |$)/g))
          for (const c of cols?.split(', ') ?? ['']) opened.push(`${c ? 'column' : 'table'} ${name}${c && '.' + c} ${role} ${verb.toUpperCase()}`)
  assert.equal(expected.length, 30)
  assert.deepEqual(opened.sort(), expected, '되돌리기가 거둔 권한만 정확히 다시 줌')
  const revoked = [...shut.slice(shut.indexOf('revoke execute')).matchAll(/public\.(\w+)/g)].map((m) => m[1])
  const loginNames = [...new Set(expected.map((x) => x.split(/[ .(]/)[1]))].sort()
  assert.deepEqual([...new Set(revoked)].sort(), loginNames, '예상 목록과 거두는 목록이 같음')
  assert.ok(loginNames.every((n) => !/^(board_|anon_board_|notice_)/.test(n)), '운영자 로그인, 문의, 공지는 닫지 않음')
  for (const f of ['src/admin/api.ts', 'src/board.ts', 'src/notices.ts', 'src/server.ts']) for (const n of loginNames) assert.ok(!read(f).includes(`'${n}'`), `${f}: 닫을 ${n}을 씀`)
  for (const f of ['old-login-close', 'old-login-close-undo', 'old-login-check']) assert.ok(!/\b(drop (?!table public\.direct_messages')|truncate|delete from|insert into|create |alter (?!publication supabase_realtime ))/i.test(login(f)), `${f}: 표나 자료를 건드림`)
  console.log('OK 예전 로그인 기능 닫기 SQL 구성(파일만 읽고 서버에는 접속하지 않음)')
}

// ── 사용자 앱과 운영자 페이지 분리 ──
{
  const seen = new Map<string, string>()
  const visit = (f: string) => {
    if (seen.has(f)) return
    const text = read(f)
    seen.set(f, text)
    for (const m of text.matchAll(/(?:from|import)\s*\(?\s*'(\.[^']+)'/g)) {
      if (/\.(css|png|webp|svg|woff2)$/.test(m[1])) continue
      const base = new URL(m[1], 'file:///' + f).pathname.slice(1)
      const hit = [base, base + '.ts', base + '.tsx'].find((x) => { try { read(x); return true } catch { return false } })
      assert.ok(hit, `${f} → ${m[1]}`)
      visit(hit)
    }
  }
  visit('src/main.tsx')
  assert.ok(seen.size > 30 && seen.has('src/components/InquiryBoard.tsx'))
  for (const [f, text] of seen) {
    assert.ok(!f.startsWith('src/admin/'), `사용자 앱이 ${f}를 불러옴`)
    assert.ok(!/supabase-js|signInWithPassword|admin\.html|board_is_admin/.test(text), `${f}: 로그인·운영자 코드`)
    if (f !== 'src/demoServer.ts') assert.ok(!/anon_board_admin|notice_save|notice_delete/.test(text), f)
    assert.ok(!text.includes('dangerouslySetInnerHTML'), f)
  }
  assert.ok(!read('index.html').includes('admin'))
  const adminHtml = read('admin.html')
  assert.match(adminHtml, /name="robots" content="noindex/)
  assert.ok(adminHtml.includes('/src/admin/main.tsx') && !adminHtml.includes('manifest'))
  for (const f of ['AdminApp.tsx', 'AdminPosts.tsx', 'AdminNotices.tsx']) assert.ok(!read('src/admin/' + f).includes('dangerouslySetInnerHTML'))
  assert.ok(!/localStorage/.test(read('src/board.ts') + read('src/components/InquiryBoard.tsx')), '글 내용은 기기에 저장하지 않음')
  console.log(`OK 사용자 앱(${seen.size}개 파일)에 로그인·운영자 코드 없음, 운영자 페이지는 검색 제외`)
}

// ── 예전 서버 파일(그대로 보관) ──
const sql = readFileSync(new URL('../supabase/board.sql', import.meta.url), 'utf8')
const functionNames = [...sql.matchAll(/create or replace function public\.(board_\w+)/g)].map((m) => m[1])
assert.equal(functionNames.length,9)
assert.equal((sql.match(/security definer set search_path = ''/g) ?? []).length,9)
for (const table of ['board_admins','board_posts','board_comments']) assert.ok(sql.includes(`alter table public.${table} enable row level security;`))
assert.ok(sql.includes('revoke all on public.board_admins, public.board_posts, public.board_comments from public, anon, authenticated;'))
assert.ok(!/grant\s+(insert|update|delete|all)\s+on/i.test(sql))
assert.ok(sql.includes('where (not p.is_secret or p.author_id=v_uid or v_admin)'))
assert.ok(sql.includes('not c.is_secret or c.author_id=v_uid or v_post.author_id=v_uid or v_admin'))
assert.ok(sql.includes('unique(author_id, request_id)'))
assert.ok(sql.includes('on conflict(author_id,request_id) do nothing'))
console.log('OK SQL 구성 검사: RLS·고정 search_path·권한 회수·조회 조건·중복 전송 방지 (DB 실행 검사는 별도 SQL)')

const replies = readFileSync(new URL('../supabase/board-replies.sql', import.meta.url), 'utf8')
const replyFns = [...replies.matchAll(/create or replace function public\.(board_\w+)/g)].map((m) => m[1])
assert.deepEqual(replyFns.sort(), ['board_comment_visible', 'board_get', 'board_list', 'board_reply'])
assert.equal((replies.match(/security definer set search_path = ''/g) ?? []).length, 4)
assert.ok(replies.includes('add column if not exists parent_id uuid references public.board_comments(id) on delete cascade'))
assert.ok(replies.includes("if v_parent.parent_id is not null then raise exception 'reply to reply'"))
assert.ok(replies.includes('v_secret := p_secret or v_parent.is_secret or v_post.is_secret'))
assert.ok(!/grant\s+(insert|update|delete|all)\s+on/i.test(replies))
console.log('OK 답글 SQL 구성 검사: 한 단계 답글·비밀 상속·보기 규칙 함수 (DB 실행 검사는 supabase/tests/board-replies.sql)')

// ── 공지사항 ──
const okNotice = { id: null, title: ' 점검 안내 ', body: '첫 줄\r\n둘째 줄 ', pinned: true }
assert.deepEqual(validateNotice(okNotice), { id: null, title: '점검 안내', body: '첫 줄\n둘째 줄', pinned: true })
for (const title of ['', '  ', '가'.repeat(81), '두\n줄']) assert.throws(() => validateNotice({ ...okNotice, title }))
for (const body of ['', ' \n ', '가'.repeat(3001), '\u0000']) assert.throws(() => validateNotice({ ...okNotice, body }))
const row = (id: string) => ({ id, title: 't', body: 'b', pinned: false, created_at: '', updated_at: null })
assert.equal(unseenCount([row('a'), row('b')], ['b', 'zz']), 1)
const noticeSql = readFileSync(new URL('../supabase/notices.sql', import.meta.url), 'utf8')
assert.equal((noticeSql.match(/security definer set search_path = ''/g) ?? []).length, 3)
assert.equal((noticeSql.match(/if not public\.board_is_admin\(\) then raise exception/g) ?? []).length, 2, '등록·수정·삭제는 관리자만')
assert.ok(noticeSql.includes('alter table public.notices enable row level security;'))
assert.ok(noticeSql.includes('revoke all on public.notices from public, anon, authenticated;'))
assert.ok(!/grant\s+(select|insert|update|delete|all)\s+on/i.test(noticeSql))
assert.ok(!/grant execute on function public\.notice_(save|delete)[^;]*anon/.test(noticeSql))
{
  // 공지를 본 것으로 하는 때: 불러오거나 문의 탭에 보이는 것만으로는 아니고, markNoticesSeen을 부른 뒤부터
  const kept = new Map([['cloud-quest-notices-seen-v1', '["a","지워진 공지"]']])
  const g = globalThis as unknown as { localStorage: unknown; fetch: unknown }
  const old = { localStorage: g.localStorage, fetch: g.fetch }
  g.localStorage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }
  let fail = false
  g.fetch = async () => {
    if (fail) throw new TypeError('offline')
    return new Response(JSON.stringify({ notices: [{ ...row('b'), pinned: true }, row('a')] }), { headers: { 'content-type': 'application/json' } })
  }
  const N = await import('../src/notices')
  N.markNoticesSeen()
  const before = kept.get('cloud-quest-notices-seen-v1')
  await N.refreshNotices()
  assert.equal(kept.get('cloud-quest-notices-seen-v1'), before, '불러오기만 해서는 본 것이 아님')
  N.markNoticesSeen()
  assert.deepEqual([...kept].map(([k, v]) => [k, JSON.parse(v)]), [['cloud-quest-notices-seen-v1', ['b', 'a']]], '예전 키 그대로, 지금 있는 공지만')
  fail = true
  await N.refreshNotices()
  assert.deepEqual(JSON.parse(kept.get('cloud-quest-notices-seen-v1')!), ['b', 'a'], '연결 실패로 본 기록이 바뀌지 않음')
  Object.assign(g, old)
  // 본 것으로 하는 코드는 공지 목록(공지 탭)에만 있다
  const list = read('src/components/Notices.tsx')
  assert.ok(list.indexOf('markNoticesSeen()') < list.indexOf('export function PinnedNotices'))
  for (const f of ['src/App.tsx', 'src/components/InquiryBoard.tsx', 'src/components/Home.tsx']) assert.ok(!read(f).includes('markNoticesSeen'), f)
}
console.log('OK 공지사항 입력 검사·안 읽은 수·관리자만 쓰기(SQL 구성 검사, DB 실행 검사는 아님)')

// ── 계정 삭제 ──
const delFn = readFileSync(new URL('../supabase/functions/delete-account/index.ts', import.meta.url), 'utf8')
assert.ok(delFn.includes('admin.auth.getUser(jwt)'), '토큰으로 본인을 확인')
assert.ok(delFn.includes('admin.auth.admin.deleteUser(data.user.id)'), '토큰 주인만 삭제')
assert.ok(!/req\.json\(\)/.test(delFn), '요청 본문의 id를 쓰지 않음')
// auth.users·profiles를 가리키는 모든 표는 계정 삭제를 막지 않아야 한다(cascade 또는 set null)
const { readdirSync } = await import('node:fs')
const sqlDir = new URL('../supabase/', import.meta.url)
const refs = readdirSync(sqlDir)
  .filter((f) => f.endsWith('.sql'))
  .flatMap((f) => readFileSync(new URL(f, sqlDir), 'utf8').match(/references\s+(auth\.users|public\.profiles)\s*\(id\)[^,\n]*/gi) ?? [])
assert.ok(refs.length >= 6)
for (const r of refs) assert.ok(/on delete (cascade|set null)/i.test(r), `계정 삭제를 막는 참조: ${r}`)
console.log(`OK 계정 삭제 함수: 토큰 주인만 삭제, 계정을 가리키는 참조 ${refs.length}곳 모두 cascade/set null`)
