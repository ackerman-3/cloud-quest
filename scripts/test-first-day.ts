// 처음 쓴 날(firstDay)과 머리·소품 목록: 새 기기, 옛 기록, 8f7d605의 기록(early), 백업, 초기화, 랜덤
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CHARS } from '../src/data/characters'
import { cleanLook, FACE_PROPS, HAIRS, PROPS, randomLook } from '../src/data/mates'
import * as S from '../src/store'
import type { Progress } from '../src/store'

const storage = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) } })
const today = S.today()
const at = (d: string) => new Date(`${d}T12:00:00`).getTime()
/** App.tsx가 앱을 열 때처럼 읽고 출석한다 */
const open = (raw?: unknown) => {
  if (raw !== undefined) storage.set(S.PROGRESS_KEY, typeof raw === 'string' ? raw : JSON.stringify(raw))
  const next = S.checkIn(S.loadProgress())
  if (next) S.saveProgress(next)
  return S.loadProgress()
}
const wrap = (x: object) => JSON.stringify({ app: 'cloud-quest', progress: x })
const restored = (text: string) => {
  const r = S.readBackup(text)
  assert.ok('p' in r, JSON.stringify(r))
  return r
}

// ── 머리와 소품은 누구나 모두 ──
assert.deepEqual([HAIRS.length, PROPS.filter((x) => !FACE_PROPS.includes(x.id)).length], [33, 8])
const dice = new Set<string>()
for (let i = 0; i < 20000; i++) {
  const l = randomLook(i % 2 ? 'f' : 'm')
  dice.add(l.hairStyle)
  PROPS.forEach((x) => x.on(l) && dice.add(x.id))
}
const missing = HAIRS.filter((h) => !dice.has(h.id)).map((h) => h.label)
assert.deepEqual(missing, HAIRS.filter((h) => h.gender !== 'f' && h.gender !== 'm').map((h) => h.label), '성별이 있는 머리는 랜덤에 모두 나옴')
for (const id of ['earring', 'chain', 'headset', 'mug']) assert.ok(dice.has(id), id)
console.log('OK 머리 33개와 소품 8개, 랜덤에도 모두 나옴')

// ── 새 기기 ──
const fresh = open()
assert.deepEqual([fresh.firstDay, fresh.attendance], [today, [today]])
assert.equal((JSON.parse(storage.get(S.PROGRESS_KEY)!) as Progress).firstDay, today, '첫 출석과 함께 저장됨')
assert.deepEqual(open(), fresh)

// ── 옛 기록(9bf47da): 처음 쓴 날만 더해지고 나머지는 그대로 ──
const look = cleanLook({ ...CHARS.boan, hairStyle: 'wolf-1', earring: true, headset: true, chain: true, mug: '#26272c' }, CHARS.boan)
const old = {
  version: 1, dailyGoal: 2, attendance: ['2026-11-25', today],
  completions: [{ projectId: 'flower-shop', date: '2026-11-21', ts: at('2026-11-21'), stars: 3, peeked: false, counted: true, review: false }],
  mates: { senior: { name: '옛선배', gender: 'm', persona: 'server', look, at: at('2026-12-17') } },
}
const bare = { version: 1, dailyGoal: 2, completions: [] }
const olds: Record<string, [unknown, string]> = {
  '모두 있음': [old, '2026-11-21'],
  꾸미기만: [{ ...bare, mates: old.mates }, '2026-12-17'],
  선물만: [{ ...bare, gifts: [{ ts: at('2026-12-02'), to: 'lead', item: 'tea', cost: 100, points: 10 }] }, '2026-12-02'],
  출석만: [{ ...bare, attendance: ['2026-12-20'] }, '2026-12-20'],
  '빈 기록': [bare, today],
  '목록이 상함': [{ ...old, gifts: {}, talks: [null] }, today],
  '읽을 수 없음': ['{oops', today],
}
for (const [name, [raw, day]] of Object.entries(olds)) {
  storage.set(S.PROGRESS_KEY, typeof raw === 'string' ? raw : JSON.stringify(raw))
  const p = S.loadProgress()
  assert.equal(p.firstDay, day, name)
  if (typeof raw !== 'string') {
    const { firstDay: _f, team: _t, ...rest } = p
    assert.deepEqual(rest, raw, `${name}: 나머지 기록은 그대로`)
  }
}
console.log(`OK 새 기기와 옛 기록 ${Object.keys(olds).length}가지`)

// ── 테스트 페이지(8f7d605)의 기록과 백업: early가 있어도 그대로 열린다 ──
const tested = { ...old, team: ['lead', 'senior', 'peer'], early: true, firstDay: '2026-11-21' }
const kept = open(tested)
assert.deepEqual(kept, { ...tested, team: kept.team })
assert.deepEqual(S.matesOf(kept).senior.look, look, '입고 있는 모습 그대로')
for (const early of [true, false, 'yes', null]) {
  const r = restored(wrap({ ...tested, early }))
  assert.deepEqual([r.odd, r.p.firstDay, r.p.completions, S.matesOf(r.p).senior.look], [0, '2026-11-21', old.completions, look], `백업의 early ${early}`)
}
console.log('OK early가 든 기록과 백업')

// ── 백업과 초기화 ──
for (const text of [wrap(old), JSON.stringify(old)]) assert.deepEqual([restored(text).odd, restored(text).p.firstDay], [0, '2026-11-21'], '옛 백업')
for (const p of [kept, fresh]) assert.deepEqual(restored(S.exportJson(p)), { p, odd: 0 }, '새 백업은 그대로 돌아옴')
for (const firstDay of ['2099-01-01', '2020-01-01', '', 5]) {
  const r = restored(wrap({ ...old, firstDay }))
  assert.deepEqual([r.odd, r.p.firstDay], [1, '2026-11-21'], `이상한 날짜 ${firstDay}`)
}
assert.equal(S.keepFirstDay(kept, fresh).firstDay, '2026-11-21', '새 기기에서 옛 백업')
assert.equal(S.keepFirstDay(fresh, kept).firstDay, '2026-11-21', '오래 쓴 기기에서 새 백업')
const empty = open(S.keepFirstDay({ ...S.emptyProgress(), dailyGoal: 3 }, kept))
assert.deepEqual([empty.firstDay, empty.dailyGoal, empty.completions, empty.mates], ['2026-11-21', 3, [], undefined], '초기화 뒤')
const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
assert.ok(src('App.tsx').includes('setProgress(keepFirstDay(') && src('components/Home.tsx').includes('setProgress(keepFirstDay('), '초기화와 불러오기가 처음 쓴 날을 이어받음')
console.log('OK 백업, 이상한 날짜, 초기화')
