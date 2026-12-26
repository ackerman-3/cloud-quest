// 백업 불러오기 검사: 정상 백업은 옛 형식까지 그대로이고 골드도 같은지, 값을 고친 백업으로 골드가 늘지 않는지
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cleanBackup } from '../src/backupCheck'
import { FURNITURE } from '../src/data/office'
import { PROJECTS } from '../src/data/projects'
import { friend, FRIENDS, GIFTS, giftPoints } from '../src/data/rewards'
import * as S from '../src/store'
import type { Completion, Progress } from '../src/store'

const at = (d: string, h = 12) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime()
const ids = [1, 2, 3].flatMap((lv) => PROJECTS.filter((p) => p.level === lv).slice(0, 3).map((p) => p.id))
const done = (projectId: string, date: string, stars = 3, x: Partial<Completion> = {}, h = 12): Completion => ({ projectId, date, ts: at(date, h), stars, peeked: false, counted: true, review: false, ...x })
const base = (x: Partial<Progress> = {}): Progress => ({ ...S.emptyProgress(), firstDay: '2026-11-18', ...x })
const read = (p: unknown) => {
  const r = S.readBackup(JSON.stringify({ app: 'cloud-quest', progress: p }))
  assert.ok('p' in r, JSON.stringify(r))
  return r
}
const same = (p: Progress, name: string) => {
  const r = read(p)
  assert.deepEqual([r.odd, r.p, S.goldBalance(r.p), S.goldEarned(r.p), S.goldSpent(r.p)], [0, p, S.goldBalance(p), S.goldEarned(p), S.goldSpent(p)], name)
}

// ── 정상 백업은 그대로 ──
const gift = (item: string, cost: number, points: number, date: string, to = 'lead') => ({ ts: at(date), to, item, cost, points })
const old = base({
  completions: [done(ids[0], '2026-11-18', 1, { peeked: true }), done(ids[1], '2026-11-18'), done(ids[0], '2026-11-18', 3, { counted: false }, 13), done(ids[0], '2026-11-25', 3, { review: true }), done(ids[0], '2026-11-25', 2, { counted: false, review: true }, 13)],
  attendance: ['2026-11-20', '2026-11-21', '2026-11-25'],
  // 11월 가격과 점수(좋아하면 2배, 싫어하면 절반), 12월 1일 뒤의 가격과 점수
  gifts: [gift('plant', 200, 40, '2026-11-21', 'senior'), gift('book', 300, 30, '2026-11-22'), gift('pen', 700, 35, '2026-11-23'), gift('ticket', 900, 180, '2026-11-24', 'peer'), gift('beans', 450, 90, '2026-11-28'), gift('americano', 50, 3, '2026-11-28', 'peer'), gift('ticket', 1500, 170, '2026-12-02', 'jake'), gift('sports', 70, 4, '2026-12-10'), gift('snack', 80, 18, '2026-12-20')],
  purchases: [{ ts: at('2026-12-06'), item: 'rubber_duck', cost: 80 }, { ts: at('2026-12-07'), item: 'arcade', cost: 800 }, { ts: at('2026-12-07'), item: 'arcade', cost: 800 }],
  talks: [{ ts: at('2026-11-28'), to: 'bahee', date: '2026-11-28' }],
  practices: [{ projectId: ids[0], kind: 'quiz', date: '2026-11-28', ts: at('2026-11-28'), peeked: true, counted: true }, { projectId: ids[0], kind: 'quiz', date: '2026-11-28', ts: at('2026-11-28', 14), peeked: false, counted: false }, { projectId: ids[0], kind: 'design', date: '2026-11-28', ts: at('2026-11-28', 15), peeked: false, counted: true }],
  seenEpisodes: ['lead-1'],
  layout: { rubber_duck: { host: 'shelf_basic', spot: 0 } },
})
same(old, '11월부터 12월까지의 옛 기록')
for (const id of ['plant', 'book', 'pen', 'ticket']) assert.ok(old.gifts!.some((g) => g.item === id))
{
  // 첫 버전: 겉 포장, 팀, 출석, 선물이 없다
  const first = { version: 1, dailyGoal: 3, completions: old.completions }
  const r = S.readBackup(JSON.stringify(first))
  assert.ok('p' in r && r.odd === 0)
  assert.deepEqual([r.p.completions, r.p.dailyGoal, r.p.attendance, r.p.gifts, S.goldBalance(r.p)], [first.completions, 3, undefined, undefined, S.goldBalance(first as Progress)])
}
{
  // 지금 앱의 함수로 만든 기록: 모든 가구, 모든 성격이 주고받을 수 있는 모든 간식·선물
  let p = base()
  for (const id of [ids[0], ids[1], ids[0]]) p = S.recordCompletion(p, id, 2, false).next
  for (const kind of ['quiz', 'quiz', 'design'] as const) p = S.recordPractice(p, ids[0], kind, false).next
  p = S.checkIn(p)!
  p = S.logTalk(S.logTalk(p, 'lead').next, 'lead').next
  for (const f of FURNITURE.filter((x) => x.price > 0)) p = S.buyItem(p, f.id, f.price)
  for (const f of FRIENDS) for (const g of GIFTS) for (const wish of g.gift ? [false] : [false, true]) p = S.giveGift(p, 'peer', g.id, g.price, giftPoints(friend(f.id), g, wish))
  same(p, '지금 앱의 기록')
}
{
  // 시간대와 시계 차이: 가장 이른 곳(UTC+14)과 늦은 곳(UTC-12)에서 쓴 기록, 다른 기기보다 하루 빠른 시계
  const now = Date.UTC(2026, 11, 26, 12)
  const zone = (h: number, t = now) => ({ ...done(ids[0], new Date(t + h * 3600000).toISOString().slice(0, 10)), ts: t })
  for (const c of [zone(14), zone(-12), zone(14, now + 86400000), zone(14, Date.UTC(2026, 11, 1, 10)), zone(-12, Date.UTC(2026, 11, 1, 11, 59))]) assert.equal(cleanBackup(base({ completions: [c], attendance: [c.date] }), now).odd, 0, `${c.date} ${new Date(c.ts).toISOString()}`)
  // 여행으로 날짜가 하루 돌아간 기록도 복습 표시가 바뀌지 않는다
  same(base({ completions: [{ ...done(ids[0], '2026-12-02'), ts: Date.UTC(2026, 11, 1, 22) }, { ...done(ids[0], '2026-12-01'), ts: Date.UTC(2026, 11, 2, 5) }] }), '날짜가 돌아간 여행')
}
// 지금 없는 프로젝트의 기록과 모르는 자리에 준 선물도 남긴다
same(base({ completions: [done('없어진-프로젝트', '2026-12-01')], gifts: [gift('tea', 100, 10, '2026-12-01', '누구')] }), '없어진 것')
console.log('OK 정상 백업: 옛 가격과 점수, 없어진 물건, 시간대 차이까지 그대로, 골드 같음')

// ── 고친 값 하나마다: 골드(번 것 - 쓴 것)와 팀워크가 원래보다 늘지 않고, 알림 수에 잡힌다 ──
const net = (p: Progress) => S.goldEarned(p) - S.goldSpent(p)
const team = (p: Progress) => (['lead', 'senior', 'peer'] as const).reduce((s, x) => s + S.teamwork(p, x), 0)
let tried = 0
const forge = (list: 'completions' | 'practices' | 'gifts' | 'purchases' | 'talks', i: number, x: object) => {
  const bad = structuredClone(old) as unknown as Record<string, object[]>
  bad[list][i] = { ...bad[list][i], ...x }
  const r = read(bad)
  const name = `${list}[${i}] ${JSON.stringify(x)}`
  assert.ok(r.odd > 0, `${name}: 알림`)
  assert.ok(Number.isFinite(net(r.p)) && net(r.p) <= net(old), `${name}: 골드 ${net(old)} → ${net(r.p)}`)
  assert.ok(team(r.p) <= team(old), `${name}: 팀워크`)
  tried++
  return r.p
}
const badTimes = [{ date: '2099-01-01' }, { date: '2020-01-01' }, { date: '2026-02-30' }, { date: '' }, { date: '2026-12-1' }, { date: '2026-12-01T00' }, { ts: 0 }, { ts: -1 }, { ts: 1.5 }, { ts: 9e15 }, { date: '2099-01-01', ts: at('2099-01-01') }]
old.completions.forEach((_, i) => [...badTimes, ...[1000, 0, -3, 2.5, 4].map((stars) => ({ stars }))].forEach((x) => forge('completions', i, x)))
old.practices!.forEach((_, i) => [...badTimes, { kind: 'all' }, { kind: 'constructor' }].forEach((x) => forge('practices', i, x)))
old.talks!.forEach((_, i) => badTimes.forEach((x) => forge('talks', i, x)))
old.gifts!.forEach((g, i) => {
  for (const cost of [-1000, 0, 1, 0.5, 1e9]) assert.equal(forge('gifts', i, { cost }).gifts![i].cost, GIFTS.find((x) => x.id === g.item)!.price)
  for (const points of [1e9, 9999, -5, 0, 7.5]) assert.ok(read({ ...old, gifts: old.gifts!.map((x, j) => (j === i ? { ...x, points } : x)) }).p.gifts![i].points <= 45 + g.cost / 10, '점수는 정해진 값으로')
})
old.purchases!.forEach((x, i) => [-1000, 0, 1, 1e9].forEach((cost) => assert.equal(forge('purchases', i, { cost }).purchases![i].cost, x.cost)))
for (const i of [2, 4]) forge('completions', i, { counted: true })
forge('completions', 3, { review: false })
forge('practices', 1, { counted: true })
{
  const more = (x: Partial<Progress>) => read({ ...old, ...x })
  const today = S.today()
  const days = more({ attendance: [...old.attendance!, ...old.attendance!, '2027-13-01', '2099-01-01', '2020-01-01', '', 'x'] })
  assert.deepEqual([days.p.attendance, days.odd, net(days.p)], [old.attendance, 8, net(old)], '겹친 출석과 없는 날짜')
  assert.equal(more({ attendance: Array.from({ length: 1000 }, () => today) }).p.attendance!.length, 1)
  const items = more({ purchases: [...old.purchases!, ...['없는 가구', '__proto__', 'plant_basic', 'm_first'].map((item) => ({ ts: 1, item, cost: -500 }))], gifts: [...old.gifts!, { ts: 1, to: 'lead', item: '없는 선물', cost: -500, points: 999 }] })
  assert.deepEqual([items.p, items.odd], [old, 5], '판 적 없는 물건')
  // 옛 가격과 2배 점수는 그때의 기록에만 인정한다
  const late = more({ gifts: [gift('plant', 200, 40, '2026-12-20'), gift('beans', 450, 90, '2026-12-20'), gift('headphone', 2000, 400, '2026-12-02')] }).p.gifts!
  assert.deepEqual(late.map((g) => [g.cost, g.points]), [[500, 40], [450, 45], [2000, 200]], '지금 값으로 고치되 점수를 올려 주지는 않음')
}
assert.ok(tried > 150)
console.log(`OK 고친 백업 ${tried}가지: 골드와 팀워크가 늘지 않고 몇 개인지 알림`)

// ── 한 항목이 이상해도 나머지는 남고, 앱을 켤 때 읽는 기록은 건드리지 않는다 ──
{
  const r = read({ ...old, completions: [...old.completions, done(ids[2], '2099-01-01')] })
  assert.deepEqual([r.p, r.odd], [old, 1])
  const storage = new Map([[S.PROGRESS_KEY, JSON.stringify({ ...old, completions: [done(ids[0], '2099-01-01', 1000)] })]])
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => storage.get(k) ?? null } })
  assert.equal(S.loadProgress().completions[0].stars, 1000)
}
// 파일, 붙여 넣기, iCloud가 모두 같은 함수를 지나는지
const card = readFileSync(new URL('../src/components/DataCard.tsx', import.meta.url), 'utf8')
for (const x of ['restore(await f.text())', 'restore(pasted)', 'restore(r.text)']) assert.ok(card.includes(x), x)
assert.deepEqual([card.split('readBackup(').length, card.split('onRestore(').length, /JSON\.parse/.test(card)], [2, 2, false], '다른 길로 불러오지 않음')
console.log('OK 나머지 기록 유지, 세 가지 불러오기에 모두 적용')
