// 새 사용자에게 숨긴 머리와 소품: 새 사용자, 예전 사용자, 옛 백업, 새 백업, 초기화, 랜덤
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CHARS } from '../src/data/characters'
import { EXTRAS, pickable } from '../src/data/extras'
import { cleanLook, defaultMate, HAIRS, PROPS, randomLook, SEAT_IDS, withGender, type Gender } from '../src/data/mates'
import type { Look } from '../src/pixel'
import * as S from '../src/store'
import type { Progress } from '../src/store'

const storage = new Map<string, string>()
let full = false
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('quota')
      storage.set(k, v)
    },
  },
})
const stored = () => JSON.parse(storage.get(S.PROGRESS_KEY)!) as Progress
/** App.tsx가 앱을 열 때 하는 일: 읽고, 표시를 남기고, 출석한다 */
const open = (raw?: unknown) => {
  if (raw !== undefined) storage.set(S.PROGRESS_KEY, typeof raw === 'string' ? raw : JSON.stringify(raw))
  S.saveProgress(S.loadProgress())
  const next = S.checkIn(S.loadProgress())
  if (next) S.saveProgress(next)
  return S.loadProgress()
}
const restored = (text: string) => {
  const r = S.readBackup(text)
  assert.ok('p' in r, JSON.stringify(r))
  return r
}
const seen = (p: Progress) => [HAIRS.filter((h) => pickable(p)('hair', h.id)).length, PROPS.filter((x) => pickable(p)('prop', x.id)).length]
const ALL = [33, 13]
const LESS = [18, 9]
const today = S.today()
const wears = (l: Look) => EXTRAS.hair.includes(l.hairStyle) || PROPS.some((x) => EXTRAS.prop.includes(x.id) && x.on(l))

// ── 목록: 정한 이름과 정확히 같다 ──
assert.deepEqual(EXTRAS.hair.map((id) => HAIRS.find((h) => h.id === id)?.label), ['히피펌', '폭탄머리', '반묶음', '방울번', '꽃핀 웨이브', '리본 포니테일', '리본 양갈래', '꽃잎 단발', '시스루 댄디', '볼륨 가르마', '울프컷 1', '울프컷 2', '쉼표 가르마', '올린 앞머리', '작은 상투'])
assert.deepEqual(EXTRAS.prop.map((id) => PROPS.find((x) => x.id === id)?.label), ['귀걸이', '목걸이', '헤드셋', '머그컵'])
console.log('OK 숨기는 머리 15개, 소품 4개')

// ── 새 사용자 ──
let p = open()
assert.deepEqual([p.early, p.firstDay, p.attendance, seen(p)], [undefined, today, [today], LESS])
for (let i = 0; i < 3; i++) p = open()
p = S.recordCompletion(S.setMates(p, { lead: { ...defaultMate('lead'), name: '김팀장' } }), 'flower-shop', 3, false).next
p = open(p)
assert.deepEqual([p.early, seen(p)], [undefined, LESS], '출석, 완료, 꾸미기를 해도 예전 사용자가 되지 않음')
for (const s of SEAT_IDS) {
  const m = defaultMate(s)
  for (const g of ['f', 'm'] as Gender[]) assert.ok(!wears(withGender(m, g).look) && !wears(withGender(withGender(m, g), g === 'f' ? 'm' : 'f').look), `${s} 기본 모습과 성별 바꾸기`)
}
const dice = { hair: new Set<string>(), prop: new Set<string>(), all: new Set<string>() }
for (let i = 0; i < 20000; i++) {
  const g = i % 2 ? 'f' : 'm'
  const l = randomLook(g, pickable(p))
  assert.ok(!wears(l) && !wears(randomLook(g)))
  dice.hair.add(l.hairStyle)
  PROPS.forEach((x) => x.on(l) && dice.prop.add(x.id))
  const o = randomLook(g, pickable({ early: true }))
  if (wears(o)) [o.hairStyle, ...PROPS.filter((x) => x.on(o)).map((x) => x.id)].forEach((x) => dice.all.add(x))
}
assert.equal(dice.hair.size, 17, '대머리를 뺀 나머지 머리는 모두 나옴')
assert.ok([...EXTRAS.hair, ...EXTRAS.prop].every((x) => dice.all.has(x)), '예전 사용자의 랜덤에는 숨긴 것도 모두 나옴')
console.log('OK 새 사용자: 켜기, 출석, 완료, 꾸미기, 성별, 랜덤 4만 번에 숨긴 것이 없음')

// ── 예전 사용자: 표시가 없는 기록이 이미 있는 기기 ──
const look = cleanLook({ ...CHARS.boan, hairStyle: 'wolf-1', earring: true, headset: true, chain: true, mug: '#26272c' }, CHARS.boan)
const old = {
  version: 1, dailyGoal: 2, attendance: ['2026-11-25', today],
  completions: [{ projectId: 'flower-shop', date: '2026-11-21', ts: new Date('2026-11-21T12:00:00').getTime(), stars: 3, peeked: false, counted: true, review: false }],
  mates: { senior: { name: '옛선배', gender: 'm', persona: 'server', look, at: new Date('2026-12-17T12:00:00').getTime() } },
}
const olds: Record<string, [unknown, string]> = {
  '모두 있음(오늘 이미 출석)': [old, '2026-11-21'],
  '꾸미기만': [{ version: 1, dailyGoal: 2, completions: [], mates: old.mates }, '2026-12-17'],
  '선물만': [{ version: 1, dailyGoal: 2, completions: [], gifts: [{ ts: new Date('2026-12-02T12:00:00').getTime(), to: 'lead', item: 'tea', cost: 100, points: 10 }] }, '2026-12-02'],
  '출석만': [{ version: 1, dailyGoal: 2, completions: [], attendance: ['2026-12-20'] }, '2026-12-20'],
  '예전 버전에서 초기화': [{ version: 1, dailyGoal: 2, completions: [] }, today],
  '목록이 상함': [{ ...old, gifts: {}, talks: [null] }, today],
  '읽을 수 없는 기록': ['{oops', today],
}
for (const [name, [raw, day]] of Object.entries(olds)) {
  storage.clear()
  storage.set(S.PROGRESS_KEY, typeof raw === 'string' ? raw : JSON.stringify(raw))
  const a = S.loadProgress()
  assert.deepEqual([a.early, a.firstDay, seen(a)], [true, day, ALL], name)
  if (typeof raw !== 'string') {
    const { early: _e, firstDay: _f, team: _t, ...rest } = a
    assert.deepEqual(rest, raw, `${name}: 나머지 기록은 그대로`)
  }
  S.saveProgress(a)
  assert.deepEqual([stored().early, stored().firstDay], [true, day], `${name}: 저장됨`)
  assert.deepEqual(S.loadProgress(), a, `${name}: 다시 열어도 같음`)
}
p = open(old)
assert.deepEqual(S.matesOf(p).senior.look, look, '입고 있는 모습 그대로')
full = true
storage.set(S.PROGRESS_KEY, JSON.stringify(old))
assert.deepEqual([S.saveProgress(S.loadProgress()), S.loadProgress().early], [false, true], '저장 공간이 꽉 차 표시를 못 남겨도 고를 수 있음')
full = false
console.log(`OK 예전 사용자 ${Object.keys(olds).length}가지: 모두 고를 수 있고 기록 그대로`)

// ── 백업 ──
const fresh = { ...S.emptyProgress(), firstDay: today, attendance: [today] }
{
  const wrap = (x: object) => JSON.stringify({ app: 'cloud-quest', progress: x })
  for (const text of [wrap(old), JSON.stringify(old)]) {
    const r = restored(text)
    assert.deepEqual([r.odd, r.p.early, r.p.firstDay, seen(r.p), S.matesOf(r.p).senior.look], [0, true, '2026-11-21', ALL, look], '옛 백업')
  }
  const early = open(old)
  assert.deepEqual(restored(S.exportJson(early)), { p: early, odd: 0 }, '예전 사용자의 새 백업')
  assert.deepEqual(restored(S.exportJson(fresh)), { p: fresh, odd: 0 }, '새 사용자의 새 백업은 새 사용자 그대로')
  // 이상한 값은 고치고 세되, 그 때문에 예전 사용자가 되지는 않는다
  for (const x of [{ firstDay: '2099-01-01' }, { firstDay: '2020-01-01' }, { firstDay: 5 }, { firstDay: '' }, { early: 'yes' }, { early: false }]) {
    const r = restored(wrap({ ...fresh, ...x }))
    assert.deepEqual([r.odd, r.p.early, r.p.firstDay], [1, undefined, today], JSON.stringify(x))
  }
  assert.equal(restored(wrap({ ...old, firstDay: '2099-01-01', early: true })).p.firstDay, '2026-11-21')
  // 불러온 뒤: 기기와 백업 중 하나라도 예전 사용자면 예전 사용자, 처음 쓴 날은 이른 쪽
  const load = (b: Progress, device: Progress) => ({ ...b, ...S.startOf(b, device) })
  assert.deepEqual([load(early, fresh).early, load(early, fresh).firstDay], [true, '2026-11-21'], '새 기기에서 옛 백업')
  assert.deepEqual([load(fresh, early).early, load(fresh, early).firstDay], [true, '2026-11-21'], '예전 사용자의 기기에서 새 백업')
  assert.deepEqual(load(fresh, fresh), fresh)
}
console.log('OK 옛 백업, 새 백업, 이상한 값')

// ── 초기화 ──
for (const [before, want] of [[open(old), [true, '2026-11-21', ALL]], [fresh, [undefined, today, LESS]]] as const) {
  const r = open({ ...S.emptyProgress(), dailyGoal: before.dailyGoal, ...S.startOf(before) })
  assert.deepEqual([r.early, r.firstDay, seen(r)], want, '초기화 뒤 다시 열기')
  assert.deepEqual([r.completions, r.mates], [[], undefined])
}
const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
assert.ok(src('App.tsx').includes('...startOf(progress) })') && src('components/Home.tsx').includes('...startOf(p, progress) })'), '초기화와 불러오기에서 표시를 이어받음')
console.log('OK 초기화해도 표시와 처음 쓴 날 유지')

// ── 새 사용자라도 이미 입고 있으면 그대로 ──
p = open({ ...fresh, mates: old.mates })
assert.deepEqual([p.early, S.matesOf(p).senior.look], [undefined, look])
console.log('OK 입고 있는 모습은 누구에게서도 바뀌지 않음')
