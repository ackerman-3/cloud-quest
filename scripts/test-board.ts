// 익명 게시판·공지·운영자 페이지 검사(입력, 가짜 서버의 권한, SQL 구성, 사용자 앱에 로그인 코드가 없는지)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unseenCount, validateNotice } from '../src/data/notices'
import { BOARD_CATEGORIES, boardLength, CONTEXT_MAX, designContext, newDraft, quizContext, validatePost, validateReply, type PostDraft } from '../src/data/board'
import { ADJ, cleanNickname, isNickname, NICKNAME_BLOCKED, NICKNAME_SHAPE, nicknameError, NOUN, randomNickname } from '../src/data/nicknames'
import { PROJECTS } from '../src/data/projects'
import { demoRpc, demoState } from '../src/demoServer'
import { errorKind } from '../src/server'
import { createBoardPost } from '../src/board'
import { findProjects, problemProjects } from '../src/problems'
import { emptyProgress, matesOf, type Progress } from '../src/store'

const read = (f: string) => readFileSync(new URL('../' + f, import.meta.url), 'utf8')

// ── 입력 ──
const valid: PostDraft = { title: '새 기능 문의', body: '보고 싶은 기능이 있어요.\n두 번째 줄', category: 'etc', is_private: true, context: null }
assert.deepEqual(validatePost({ ...valid, title: '  새 기능 문의  ' }), valid)
for (const title of ['', ' '.repeat(8), '가'.repeat(81), '제목\n줄바꿈', '\u0000']) assert.throws(() => validatePost({ ...valid, title }))
for (const body of ['', '\n\t  ', '가'.repeat(3001), '본문\u0000']) assert.throws(() => validatePost({ ...valid, body }))
assert.doesNotThrow(() => validatePost({ ...valid, title: '가'.repeat(80), body: '가'.repeat(3000) }))
assert.equal(boardLength('가😀'), 2)
assert.throws(() => validatePost({ ...valid, category: 'admin' as PostDraft['category'] }))
assert.equal(validateReply('  답글\n입니다  '), '답글\n입니다')
for (const bad of [' \n\t', '가'.repeat(1501)]) assert.throws(() => validateReply(bad))
assert.equal(validateReply('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>')
assert.deepEqual([newDraft().is_private, newDraft().category, newDraft('x').category], [false, 'question', 'question'], '처음은 공개, 해설에서 열면 문제 문의')
assert.deepEqual(BOARD_CATEGORIES.map((c) => [c.id, c.label]), [['question', '문제 문의'], ['bug', '오류 제보'], ['etc', '기타']])
for (const p of PROJECTS) assert.ok(boardLength(quizContext(p.title, 99)) <= CONTEXT_MAX, p.title)
for (let i = 0; i < 300; i++) assert.ok(isNickname(randomNickname()))
for (const x of ADJ) for (const y of NOUN) assert.equal(nicknameError(`${x} ${y}`), null, `${x} ${y}`)
for (const good of ['판다', '졸린판다', 'sooo', 'Cloud 9', '가 나 다', '가'.repeat(12), ' 졸린 판다 ', '판다'.normalize('NFD')]) assert.equal(nicknameError(good), null, good)
const reasons: [RegExp, string[]][] = [
  [/2~12자/, ['', ' ', '가', ' 가 ', '가'.repeat(13)]],
  [/한 칸씩/, ['졸린  판다']],
  [/한글, 영문, 숫자/, ['판다!', '판다😀', '졸린\n판다', '졸린\t판다', '졸린\u200b판다', '졸린\u00a0판다', '\u3164\u3164', '\u202e판다', 'ＡＢ', 'ㅋㅋ', 'аdmin', '판다\u0000']],
  [/운영자로 오해/, ['운영자', '운 영 자', '졸린 관리자', '운영진', '공식 계정', 'Admin', 'a D m I n', 'OPERATOR1', 'StackTory', '나 stack tory']],
]
for (const [why, list] of reasons) for (const bad of list) assert.match(nicknameError(bad) ?? '', why, JSON.stringify(bad))
assert.ok(!isNickname(' 졸린 판다') && !isNickname(null) && cleanNickname(' 졸린 판다 ') === '졸린 판다')
console.log('OK 글·답글 입력, 자동 첨부 길이, 닉네임 규칙과 막는 이유')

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

// ── 앱은 색을 고르지 않고 서버에 늘 'lemon'을 보낸다 ──
{
  const real = globalThis.fetch
  const sent: Record<string, unknown>[] = []
  globalThis.fetch = (async (_: unknown, init?: RequestInit) => {
    sent.push(JSON.parse(String(init?.body)))
    return new Response(JSON.stringify('new-id'), { status: 200, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    assert.equal(await createBoardPost(valid, '졸린 판다', 'r1'), 'new-id')
    // 예전 화면에서 색을 고른 채 남아 있던 초안도 같은 값으로 보낸다
    await createBoardPost({ ...valid, color: 'rose' } as PostDraft, '졸린 판다', 'r2')
  } finally {
    globalThis.fetch = real
  }
  assert.deepEqual(sent.map((x) => x.p_color), ['lemon', 'lemon'])
  assert.deepEqual([sent[0].p_title, sent[0].p_category, sent[0].p_private], ['새 기능 문의', 'etc', true])
  assert.ok(!('color' in newDraft()))
  assert.match(read('supabase/anon-board.sql'), /color in \('lemon'/, '서버가 받는 색')
  for (const f of ['src/components/InquiryBoard.tsx', 'src/admin/AdminPosts.tsx']) assert.ok(!/메모|note-|\.color/.test(read(f)), `${f}: 메모지 모양과 말이 남음`)
  console.log('OK 색 없이 글쓰기')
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
  assert.deepEqual([errorKind({ code: 'PT429', message: 'rate_all' }), errorKind({ code: 'PGRST202', message: '' }), errorKind({ code: 'P0002', message: '' }), errorKind({ code: '22023', message: 'bad_nickname' })], ['rate_all', 'unready', 'missing', 'nickname'])
  console.log('OK 가짜 서버: 비공개·본인 삭제·신고·운영자 권한·횟수 제한(실제 SQL 실행 검사는 아님)')
}

// ── 새 SQL 구성 ──
{
  const sql = read('supabase/anon-board.sql')
  const code = sql.replace(/--.*/g, '')
  const rule = code.slice(code.indexOf('function public.anon_board_nickname_ok'), code.indexOf('function public.anon_board_lock'))
  assert.deepEqual([...rule.matchAll(/~ '([^']+)'/g)].map((m) => m[1]), [NICKNAME_SHAPE.source, NICKNAME_BLOCKED.join('|')], '닉네임 규칙이 앱과 SQL에서 같음')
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
