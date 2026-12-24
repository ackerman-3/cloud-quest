// 예전 인물 id로 저장된 기록이 지금도 같은 자리의 기록으로 계산되는지 검사.
// 기준값(EXPECT)은 옛 인물 자료를 정리하기 전 코드(4c85656)에서 뽑은 결과다. 결과가 달라지면 코드 쪽을 고친다.
import assert from 'node:assert/strict'
import { seatOf } from '../src/data/personaSeats'
import { PERSONAS, SEAT_IDS } from '../src/data/mates'
import { FURNITURE } from '../src/data/office'
import { PROJECTS } from '../src/data/projects'

const storage = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
})
const S = await import('../src/store')
type Progress = import('../src/store').Progress

const IDS = ['boan', 'lead', 'bahee', 'jake', 'server', 'senior', 'jiae', 'jungwon', 'coding', 'peer', 'yeager', 'sunwoo']
const day = (n: number) => `2026-11-${String(n).padStart(2, '0')}`
const done = (n: number) =>
  PROJECTS.slice(0, n).map((p, i) => ({ projectId: p.id, date: day(1 + (i % 9)), ts: i + 1, stars: 1 + (i % 3), peeked: i % 4 === 0, counted: true, review: false }))
const gift = (to: string, points: number, item = 'tea') => ({ ts: 1, to, item, cost: 40, points })
const talk = (to: string, n: number) => ({ ts: n, to, date: day(n) })
const paid = FURNITURE.filter((f) => f.price > 0).slice(0, 5)
const mate = (persona: string, name: string) => ({ name, gender: 'm', persona, look: { skin: '#f7d7bd', hair: '#17151a', eye: '#302637', top: '#f7f7f9', bottom: '#262a35', shoes: '#18181c', hairStyle: 'side' }, at: 5 })
/** 열두 id 모두의 위치. 그때 팀에 있던 사람 것만 이어져야 한다 */
const spots = Object.fromEntries(IDS.map((id, i) => [`mate:${id}`, { x: 10 + i * 5, y: 90 - i * 4 }]))
const base = { version: 1, dailyGoal: 2 } as const

const RECORDS: Record<string, unknown> = {
  '팀 선택이 없던 기록': { ...base, completions: done(4), gifts: [gift('lead', 60), gift('senior', 55), gift('peer', 50)], talks: [talk('lead', 1), talk('peer', 2)], layout: spots },
  '다른 인물로 고른 팀': { ...base, completions: done(12), team: ['yeager', 'bahee', 'jiae'], gifts: IDS.map((id, i) => gift(id, 20 + i * 7, ['tea', 'beans', 'snack', 'plant'][i % 4])), talks: IDS.map((id, i) => talk(id, 1 + (i % 5))), layout: spots, layoutVer: 2, attendance: [1, 2, 3, 4].map(day) },
  '제일 많이 쌓은 기록': { ...base, completions: done(30), team: ['jake', 'jungwon', 'sunwoo'], gifts: ['jake', 'jungwon', 'sunwoo', 'bahee', 'jiae', 'yeager', 'lead', 'senior', 'peer'].flatMap((id) => ['tea', 'beans', 'snack', 'plant', 'book', 'pen', 'chicken', 'dessert'].map((item) => gift(id, 15, item))), talks: ['jake', 'jungwon', 'sunwoo'].flatMap((id) => [1, 2, 3].map((n) => talk(id, n))), purchases: paid.map((f, i) => ({ ts: i, item: f.id, cost: f.price })), layout: { ...spots, shelf_basic: { x: 48, y: 5 }, t_drip: { host: 'shelf_basic', spot: 0 }, r_lead: { host: 'shelf_basic', spot: 1 } }, layoutVer: 2, seenEpisodes: ['lead-1', 'bahee-2', 'jake-3'] },
  '자리마다 옛 성격을 고른 기록': { ...base, completions: done(3), team: ['boan', 'server', 'coding'], mates: { lead: mate('bahee', '김하나'), senior: mate('senior', '박둘'), peer: mate('yeager', '최셋') }, gifts: [gift('lead', 30), gift('jungwon', 10)], layout: { 'mate:lead': { x: 12, y: 70 }, 'mate:peer': { x: 60, y: 40 }, 'mate:jake': { x: 1, y: 1 } }, layoutVer: 3 },
  '다른 자리의 성격이 적힌 기록': { ...base, completions: [], team: ['lead', 'bahee', 'jake'], mates: { lead: mate('peer', '가나'), senior: mate('jiae', '다라'), peer: mate('없는성격', '마바') }, gifts: [gift('constructor', 99), gift('없는사람', 99)], layout: spots, layoutVer: 2 },
}

const measure = (raw: unknown) => {
  storage.set(S.PROGRESS_KEY, JSON.stringify(raw))
  const p: Progress = S.loadProgress()
  const m = S.matesOf(p)
  const lay = S.layoutOf(p)
  return {
    teamwork: SEAT_IDS.map((s) => S.teamwork(p, s)),
    mementos: [...S.earnedMementos(p)].sort().join(' '),
    titles: [...S.ownedTitles(p)].sort().join(' '),
    gold: S.goldBalance(p),
    spots: SEAT_IDS.map((s) => (lay[`mate:${s}`] ? `${lay[`mate:${s}`].x},${lay[`mate:${s}`].y}` : '-')).join(' '),
    others: Object.keys(lay).filter((k) => !SEAT_IDS.some((s) => k === `mate:${s}`)).sort().join(' '),
    mates: SEAT_IDS.map((s) => `${m[s].persona}/${m[s].name}/${m[s].gender}/${m[s].look.hairStyle}`).join(' '),
  }
}

const EXPECT: Record<string, ReturnType<typeof measure>> = {
  '팀 선택이 없던 기록': {
    teamwork: [75, 64, 56],
    mementos: 'm_first m_star t_drip',
    titles: 'design-1 skill-1 steady-1 team-2',
    gold: 430,
    spots: '15,86 35,70 55,54',
    others: 'desk_main',
    mates: 'boan/차보안/f/wave server/한서버/m/swept coding/이코딩/f/pony',
  },
  '다른 인물로 고른 팀': {
    teamwork: [170, 276, 382],
    mementos: 'm_first m_junior m_star m_streak m_ten t_drip team_photo',
    titles: 'design-1 design-2 hard-1 hard-2 skill-1 steady-1 steady-2 team-1 team-2 team-3',
    gold: 2270,
    spots: '20,82 40,66 60,50',
    others: '',
    mates: 'boan/차보안/f/wave server/한서버/m/swept coding/이코딩/f/pony',
  },
  '제일 많이 쌓은 기록': {
    teamwork: [459, 447, 429],
    mementos: 'm_first m_junior m_senior m_star m_streak m_ten t_drip t_flag t_plant team_photo',
    titles: 'design-1 design-2 design-3 hard-1 hard-2 hard-3 skill-1 skill-2 special-interior special-leave steady-1 steady-2 team-1 team-2 team-3 team-4',
    gold: 3400,
    spots: '25,78 45,62 65,46',
    others: 'shelf_basic t_drip',
    mates: 'boan/차보안/f/wave server/한서버/m/swept coding/이코딩/f/pony',
  },
  '자리마다 옛 성격을 고른 기록': {
    teamwork: [39, 16, 3],
    mementos: 'm_first m_star',
    titles: 'design-1 skill-1 steady-1',
    gold: 340,
    spots: '12,70 - 60,40',
    others: '',
    mates: 'bahee/김하나/m/side senior/박둘/m/side yeager/최셋/m/side',
  },
  '다른 자리의 성격이 적힌 기록': {
    teamwork: [0, 0, 0],
    mementos: '',
    titles: '',
    gold: 0,
    spots: '15,86 35,70 55,54',
    others: '',
    mates: 'boan/가나/m/side jiae/다라/m/side coding/마바/m/side',
  },
}

// ── 옛 id 12개 → 자리. 성격 id로도 그대로 쓴다 ──
assert.deepEqual(IDS.map(seatOf), [...Array(4).fill('lead'), ...Array(4).fill('senior'), ...Array(4).fill('peer')])
assert.deepEqual(new Set(PERSONAS.map((x) => x.id)), new Set(IDS))
for (const x of PERSONAS) assert.equal(seatOf(x.id), x.seat, x.id)
for (const id of ['constructor', '__proto__', '', '없는사람']) assert.equal(seatOf(id), null, `모르는 id ${id}`)

for (const [name, raw] of Object.entries(RECORDS)) {
  const saved = JSON.stringify(raw)
  assert.deepEqual(measure(raw), EXPECT[name], name)
  assert.equal(storage.get(S.PROGRESS_KEY), saved, `${name}: 읽기만 해서는 저장된 기록이 바뀌지 않음`)
}
console.log(`OK 옛 기록 ${Object.keys(RECORDS).length}가지: 팀워크·기념품·칭호·골드·동료 위치·고른 성격이 정리 전과 같음`)
