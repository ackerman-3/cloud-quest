// 로그인이 있던 예전 버전의 저장 데이터를 새 버전이 그대로 지키는지 검사. 실제 주소와 테스트 페이지(test: 접두어)를 각각 돌린다.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

if (!process.argv[2]) {
  const file = fileURLToPath(import.meta.url)
  for (const page of ['/cloud-quest/', '/cloud-quest-test/']) {
    const r = spawnSync(process.execPath, [...process.execArgv, file, page], { stdio: 'inherit' })
    assert.equal(r.status, 0, `${page} 검사 실패`)
  }

  // 기록을 비우는 코드는 "모든 기록 초기화"(App.tsx) 한 곳뿐이어야 한다
  const src = new URL('../src/', import.meta.url)
  const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => [f.replace(/\\/g, '/'), readFileSync(new URL(f.replace(/\\/g, '/'), src), 'utf8')])
  assert.ok(files.length > 30)
  for (const [f, text] of files) {
    assert.ok(!/clearDevice|localStorage\.clear/.test(text), `${f}: 기기를 통째로 비우는 코드`)
    if (f !== 'store.ts') assert.ok(!text.includes('cloud-quest-progress-v1') || f === 'oldAccount.ts', `${f}: 기록 키를 직접 다룸`)
  }
  assert.deepEqual(files.filter(([, t]) => /setProgress\(\{ \.\.\.emptyProgress\(\)/.test(t)).map(([f]) => f), ['App.tsx'])
  assert.ok(!/removeItem\(PROGRESS_KEY/.test(files.find(([f]) => f === 'store.ts')![1]))
  console.log('OK 기록을 비우는 코드는 "모든 기록 초기화" 한 곳뿐')
  process.exit(0)
}

const page = process.argv[2]
const test = page.includes('-test/')
const storage = new Map<string, string>()
Object.assign(globalThis, {
  location: { pathname: page, protocol: 'https:' },
  localStorage: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, String(v)),
    removeItem: (k: string) => void storage.delete(k),
  },
})
const { KEY_PREFIX } = await import('../src/env')
const { forgetOldLogin } = await import('../src/oldAccount')
const { exportJson, importJson, loadProgress, loadSession, saveProgress } = await import('../src/store')
const { DEVICE_KEY, ensureDeviceKey, boardNickname, NICKNAME_KEY } = await import('../src/boardDevice')
assert.equal(KEY_PREFIX, test ? 'test:' : '')
const P = KEY_PREFIX
const OTHER = test ? '' : 'test:' // 같은 출처를 쓰는 다른 페이지

const progress = JSON.stringify({
  version: 1,
  completions: [
    { projectId: 'flower', date: '2026-12-01', ts: 1764547200000, stars: 3, peeked: false, counted: true, review: false },
    { projectId: 'flower', date: '2026-12-05', ts: 1764892800000, stars: 2, peeked: true, counted: true, review: true },
  ],
  dailyGoal: 2, attendance: ['2026-12-01', '2026-12-05'], purchases: [{ item: 'shelf_basic', ts: 1764892900000, cost: 0 }],
  gifts: [], talks: [], practices: [], seenEpisodes: ['lead-1'], team: ['lead', 'senior', 'peer'],
})
const { PROJECTS } = await import('../src/data/projects')
const session = JSON.stringify({ projectId: PROJECTS[0].id, step: 2, peeked: false, simRuns: 1 })
const auth = JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', expires_at: 1, user: { id: 'u1' } })
const account = (x: object) => JSON.stringify({ uid: 'u1', username: 'someone', nickname: '졸린 판다', rev: 7, dirty: false, force: false, ...x })

const cases: Record<string, Record<string, string>> = {
  '로그인된 기기': { 'cloud-quest-auth': auth, 'cloud-quest-account-v1': account({}) },
  '올릴 기록이 남은 기기': { 'cloud-quest-auth': auth, 'cloud-quest-account-v1': account({ dirty: true }) },
  '통째로 바꾸기를 기다리던 기기': { 'cloud-quest-auth': auth, 'cloud-quest-account-v1': account({ dirty: true, force: true }) },
  '로그인이 만료된 기기': { 'cloud-quest-account-v1': account({ dirty: true }) },
  '로그아웃한 기기(손님 기록)': { 'cloud-quest-account-v1': account({ uid: null, username: null, nickname: null, rev: 0 }) },
  '로그인한 적 없는 기기': {},
  '깨진 로그인 정보': { 'cloud-quest-auth': '{oops', 'cloud-quest-account-v1': 'null', 'cloud-quest-auth-code-verifier': 'x', 'cloud-quest-auth-user': 'y' },
}
for (const [name, old] of Object.entries(cases)) {
  storage.clear()
  const kept: Record<string, string> = {
    [P + 'cloud-quest-progress-v1']: progress,
    [P + 'cloud-quest-session-v1']: session,
    [P + 'cloud-quest-progress-other-account']: JSON.stringify({ uid: 'u2', progress: 'keep' }),
    [P + 'cloud-quest-admin-auth']: 'admin',
    [P + 'cloud-quest-notices-seen-v1']: '["n1"]',
    [P + 'cloud-quest-icloud-auto-v1']: '1',
    // 다른 페이지의 기록과 로그인은 어느 것도 건드리지 않는다
    [OTHER + 'cloud-quest-progress-v1']: 'other-progress',
    [OTHER + 'cloud-quest-auth']: 'other-auth',
    [OTHER + 'cloud-quest-account-v1']: 'other-account',
  }
  for (const [k, v] of Object.entries(kept)) storage.set(k, v)
  for (const [k, v] of Object.entries(old)) storage.set(P + k, v)
  const before = loadProgress()
  forgetOldLogin()
  forgetOldLogin()
  assert.deepEqual(Object.fromEntries(storage), kept, `${name}: 로그인 흔적만 사라지고 나머지는 글자 하나 바뀌지 않음`)
  const p = loadProgress()
  assert.deepEqual(p, before, `${name}: 읽은 기록도 같음`)
  assert.equal(p.completions.length, 2)
  assert.equal(p.dailyGoal, 2)
  assert.ok(loadSession(), `${name}: 이어하기 유지`)
  saveProgress(p)
  assert.deepEqual(loadProgress(), before, `${name}: 저장 후 다시 읽어도 같음`)
  assert.deepEqual(importJson(exportJson(p)), before, `${name}: 백업·복원`)
}

// 게시판 비밀 값은 백업에 들어가지 않는다
const device = ensureDeviceKey()
assert.match(device, /^[0-9a-f]{64}$/)
assert.equal(ensureDeviceKey(), device, '기기 값은 한 번만 만든다')
assert.equal(boardNickname(), boardNickname())
assert.ok(storage.has(DEVICE_KEY) && storage.has(NICKNAME_KEY) && DEVICE_KEY.startsWith(P))
const backup = exportJson(loadProgress())
assert.ok(!backup.includes(device) && !backup.includes('board') && !backup.includes(boardNickname()))
console.log(`OK ${page}: 옛 기기 ${Object.keys(cases).length}가지 상황에서 기록 그대로, 백업에 게시판 비밀 값 없음`)
