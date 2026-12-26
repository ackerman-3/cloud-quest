// 칭호 28개(조건 경계값, 골드, 옛 기록, NEW 표시)와 백업·불러오기·초기화 검사
import assert from 'node:assert/strict'

const storage = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, String(v)),
    removeItem: (k: string) => void storage.delete(k),
  },
})
const { FURNITURE } = await import('../src/data/office')
const { PROJECTS } = await import('../src/data/projects')
const { GIFTS } = await import('../src/data/rewards')
const { TITLES, TITLE_SERIES, titleNews } = await import('../src/data/titles')
const { SEAT_IDS } = await import('../src/data/mates')
const S = await import('../src/store')
const { markTitlesSeen, startTitlesSeen, TITLES_SEEN_KEY, unseenTitles } = await import('../src/titlesSeen')
const { addAwards, canShowAwards } = await import('../src/titleAward')
type Progress = import('../src/store').Progress

const noon = (n: number) => new Date(2026, 10, 20 + n, 12) // 앱을 공개한 뒤의 날짜여야 백업으로 불러올 수 있다
const day = (n: number) => S.today(noon(n))
const base = (): Progress => S.emptyProgress()
let ts = 0
const c = (id: string, n: number, stars = 2, x: object = {}) => ({ projectId: id, date: day(n), ts: noon(n).getTime() + ++ts, stars, peeked: false, counted: true, review: false, ...x })
const has = (p: Progress, id: string) => S.ownedTitles(p).has(id)
/** 바로 앞까지는 없고 딱 채우면 생기는지 */
const edge = (id: string, need: number, make: (n: number) => Progress) => {
  assert.ok(!has(make(need - 1), id), `${id}: ${need - 1}에서는 없음`)
  assert.ok(has(make(need), id), `${id}: ${need}에서 받음`)
  const s = S.titleStatus(make(need - 1)).find((x) => x.t.id === id)!
  assert.deepEqual([s.cur, s.need, s.got], [need - 1, need, false], `${id}: 진행 표시`)
}
const ids = PROJECTS.map((p) => p.id)
const hard = PROJECTS.filter((p) => p.level === 3).map((p) => p.id)

// ── 목록 ──
assert.equal(TITLES.length, 28)
assert.equal(new Set(TITLES.map((t) => t.id)).size, 28)
assert.equal(new Set(TITLES.map((t) => t.name)).size, 28)
for (const s of TITLE_SERIES) assert.deepEqual(TITLES.filter((t) => t.series === s.id).map((t) => [t.tier, t.gold]), s.id === 'special' ? Array(4).fill([0, 30]) : [[1, 20], [2, 30], [3, 50], [4, 80]], s.name)
const OLD = ['rookie', 'first_project', 'perfect', 'desk_regular', 'no_overtime', 'second_take', 'star_sniper', 'senior_snack', 'ten', 'streak7', 'junior', 'senior', 'all_clear', 'decorator', 'team_player', 'att3', 'att7', 'att14', 'att30']
assert.ok(!TITLES.some((t) => OLD.includes(t.id)), '예전 id를 다시 쓰지 않음')
assert.deepEqual([S.ownedTitles(base()).size, S.goldBalance(base())], [0, 0], '처음부터 가진 칭호 없음')
assert.equal(S.titleGold(OLD), 0, '예전 id로는 골드가 생기지 않음')

// ── 조건 경계값 ──
const finish = (n: number, list = ids) => ({ ...base(), completions: list.slice(0, n).map((id) => c(id, 0)) })
for (const [i, n] of [1, 10, 25, ids.length].entries()) edge(`design-${i + 1}`, n, (k) => finish(k))
for (const [i, n] of [1, 3, 8, hard.length].entries()) edge(`hard-${i + 1}`, n, (k) => finish(k, hard))
for (const [i, n] of [1, 5, 15, 30].entries()) edge(`skill-${i + 1}`, n, (k) => ({ ...base(), completions: ids.slice(0, k).map((id) => c(id, 0, 3)) }))
assert.ok(!has({ ...base(), completions: [c(ids[0], 0, 3, { peeked: true }), c(ids[1], 0, 2)] }, 'skill-1'), '해설을 봤거나 별 2개면 아님')
assert.ok(!has({ ...base(), completions: Array.from({ length: 12 }, (_, i) => c(ids[0], i, 3)) }, 'skill-2'), '같은 프로젝트를 여러 번 해도 한 개')
for (const [i, n] of [3, 7, 14, 30].entries()) edge(`steady-${i + 1}`, n, (k) => ({ ...base(), completions: Array.from({ length: k }, (_, d) => c(ids[0], d)) }))
assert.ok(!has({ ...base(), completions: [0, 1, 3, 4].map((d) => c(ids[0], d)) }, 'steady-1'), '하루 빠지면 끊김')
assert.ok(has({ ...base(), completions: [0, 1, 2, 40].map((d) => c(ids[0], d)) }, 'steady-1'), '지금이 아니라 가장 길었던 기록')
for (const [i, n] of [1, 5, 15, 30].entries()) {
  edge(`review-${i + 1}`, n, (k) => ({ ...base(), completions: [c(ids[0], 0), ...Array.from({ length: k }, (_, d) => c(ids[0], d + 1, 2, { review: true }))] }))
  edge(`review-${i + 1}`, n, (k) => ({ ...base(), practices: Array.from({ length: k }, (_, d) => ({ projectId: ids[0], kind: d % 2 ? 'quiz' : 'design', date: day(d), ts: d, peeked: false, counted: true })) }) as Progress)
}
assert.ok(!has({ ...base(), completions: [c(ids[0], 0), c(ids[0], 0, 2, { counted: false }), c(ids[0], 1, 2, { counted: false, review: true })], practices: [{ projectId: ids[0], kind: 'quiz', date: day(0), ts: 1, peeked: false, counted: false }] }, 'review-1'), '같은 날 반복은 복습이 아님')
{
  // 실제 다시 하기 흐름: 하루에 같은 종류는 한 번만 반영된다
  const p = finish(1)
  const one = S.recordPractice(p, ids[0], 'quiz', false).next
  assert.deepEqual(S.newTitles(p, one), ['review-1'], '퀴즈만 다시 해도 바로 받음')
  assert.equal(S.titleStatus(S.recordPractice(one, ids[0], 'quiz', false).next).find((x) => x.t.id === 'review-2')!.cur, 1)
}
edge('team-1', 3, (k) => SEAT_IDS.slice(0, k).reduce((p, s) => S.logTalk(p, s).next, base()))
for (const [i, n] of [50, 150, 300].entries()) {
  edge(`team-${i + 2}`, n, (k) => ({ ...base(), gifts: SEAT_IDS.map((s, j) => ({ ts: 1, to: s, item: 'tea', cost: 0, points: j ? 999 : k })) }))
}
edge('special-leave', 3, (k) => finish(k))
assert.ok(!has({ ...base(), completions: [c(ids[0], 0), c(ids[0], 0), c(ids[1], 0), c(ids[2], 1)] }, 'special-leave'), '같은 프로젝트나 다른 날은 세지 않음')
assert.ok(has({ ...base(), completions: [c(ids[0], 0, 1), c(ids[0], 1, 3)] }, 'special-comeback'))
for (const list of [[c(ids[0], 0, 3), c(ids[0], 1, 3)], [c(ids[0], 0, 3), c(ids[0], 1, 2)], [c(ids[0], 0, 2), c(ids[1], 1, 3)]]) assert.ok(!has({ ...base(), completions: list }, 'special-comeback'))
const paid = FURNITURE.filter((f) => f.price > 0)
edge('special-interior', 5, (k) => paid.slice(0, k).reduce((p, f) => S.buyItem(p, f.id, f.price), base()))
assert.ok(!has(Array.from({ length: 9 }).reduce((p: Progress) => S.buyItem(p, paid[0].id, 1), base()), 'special-interior'), '같은 가구는 한 개')
edge('special-attendance', 30, (k) => ({ ...base(), attendance: Array.from({ length: k }, (_, d) => day(d)) }))
assert.ok(!has({ ...base(), completions: [c('없어진-프로젝트', 0, 3)], practices: [{ projectId: '없어진-프로젝트', kind: 'quiz', date: day(0), ts: 1, peeked: false, counted: true }] }, 'design-1'))
console.log('OK 칭호 28개 조건 경계값')

// ── 끝까지 얻을 수 있는지 ──
assert.ok(ids.length >= 30 && hard.length > 8 && paid.length >= 5, '프로젝트·가구 수가 조건보다 많음')
const every: Progress = {
  ...base(),
  firstDay: day(0),
  completions: [c(ids[0], 0, 2), ...ids.map((id) => c(id, 1, 3, { review: id === ids[0] })), ...Array.from({ length: 30 }, (_, d) => c(ids[0], d + 2, 3, { review: true }))],
  attendance: Array.from({ length: 30 }, (_, d) => day(d)),
  talks: SEAT_IDS.map((s) => ({ ts: noon(0).getTime(), to: s, date: day(0) })),
  gifts: SEAT_IDS.flatMap((s) => GIFTS.map((g) => ({ ts: 1, to: s, item: g.id, cost: g.price, points: g.points }))),
  purchases: paid.slice(0, 5).map((f) => ({ ts: 1, item: f.id, cost: f.price })),
}
assert.deepEqual([S.ownedTitles(every).size, S.titleGold(S.ownedTitles(every)), S.nextTitles(S.titleStatus(every)).length], [28, 1200, 0], '모두 모으면 1,200G')
{
  // "모든"은 지금 있는 프로젝트 수: 늘어나면 풀리고 골드도 줄지만 잔액은 음수가 되지 않는다
  const spare = PROJECTS.splice(PROJECTS.findIndex((p) => p.id === hard[0]), 1)[0]
  const p = { ...base(), completions: PROJECTS.map((x) => c(x.id, 0)) }
  assert.ok(has(p, 'design-4') && has(p, 'hard-4'))
  const before = S.goldBalance(p)
  const spent = S.buyItem(p, paid[0].id, before)
  assert.equal(S.goldBalance(spent), 0)
  PROJECTS.push(spare)
  assert.ok(!has(p, 'design-4') && !has(p, 'hard-4'))
  assert.equal(before - S.goldBalance(p), 160)
  assert.deepEqual([S.goldEarned(spent) - S.goldSpent(spent), S.goldBalance(spent)], [-160, 0], '이미 썼으면 0에서 멈춤')
}

// ── 골드 ──
{
  const p = finish(9)
  const q = { ...p, completions: [...p.completions, c(ids[9], 0, 1)] }
  const got = S.newTitles(p, q)
  assert.deepEqual(got, ['design-2'])
  assert.equal(S.goldBalance(q) - S.goldBalance(p), S.completionGold(q.completions[9]) + 30, '완료 골드 + 실버 30G')
  assert.equal(titleNews(['design-1', 'skill-4', 'special-leave']), '첫 삽 뜬 날 +20G · 걸어 다니는 공식 문서 +80G · 칼퇴는 내가 지킨다 +30G')
  assert.equal(titleNews(['first_project']), '')
  assert.deepEqual(S.newTitles(q, { ...q, completions: [...q.completions, c(ids[0], 0, 1, { counted: false })] }), [], '두 번 주지 않음')
  assert.ok(!/design-|title/.test(S.exportJson(q)), '칭호와 골드는 기록에 저장하지 않음')
  // 다음 칭호는 진행 비율이 가장 높은 것(3/10보다 2/3)
  const near = S.nextTitles(S.titleStatus({ ...base(), completions: [0, 1].map((d) => c(ids[0], d)) }))
  assert.equal(near[0].t.id, 'steady-1')
  assert.equal(new Set(near.filter((s) => s.t.tier).map((s) => s.t.series)).size, near.filter((s) => s.t.tier).length, '계열마다 하나')
}
console.log('OK 칭호 골드: 단계별 금액·한 번만·저장 안 함·음수 없음')

// ── NEW 표시: 학습 기록과 다른 키, 처음 업데이트한 기기에서는 NEW 없음 ──
{
  const p = finish(10)
  assert.equal(TITLES_SEEN_KEY, 'cloud-quest-titles-seen-v1')
  startTitlesSeen(p)
  assert.equal(unseenTitles(p).size, 0, '업데이트 전에 이미 채운 조건은 NEW가 아님')
  const q = S.recordPractice(p, ids[0], 'quiz', false).next
  startTitlesSeen(q)
  assert.deepEqual([...unseenTitles(q)], ['review-1'], '업데이트 뒤에 받은 것만 NEW')
  markTitlesSeen(q)
  assert.equal(unseenTitles(q).size, 0, '한 번 보면 사라짐')
  assert.deepEqual([...storage.keys()], [TITLES_SEEN_KEY], '학습 기록은 건드리지 않음')
  storage.set(TITLES_SEEN_KEY, '{깨진 값')
  assert.equal(unseenTitles(q).size, 0)
  startTitlesSeen(q)
  assert.equal(JSON.parse(storage.get(TITLES_SEEN_KEY)!).length, S.ownedTitles(q).size)
}
console.log('OK 새 배지 표시')

// ── 칭호 획득 창: 새로 받은 것만, 풀거나 쓰는 중에는 기다렸다가 한 번에 ──
{
  const idle = { playing: false, writing: false }
  const p = finish(9)
  assert.deepEqual(addAwards([], p, p), [], '이미 가진 칭호는 넣지 않음')
  assert.equal(canShowAwards([], idle), false, '새 칭호가 없으면 띄우지 않음')
  const ten = finish(10)
  const one = addAwards([], p, ten)
  assert.deepEqual(one, ['design-2'])
  const two = addAwards(one, ten, S.recordPractice(ten, ids[0], 'quiz', false).next)
  assert.deepEqual(two, ['design-2', 'review-1'], '기다리는 동안 더 받으면 함께 모음')
  assert.deepEqual(addAwards(two, p, ten), two, '같은 칭호는 한 번만')
  assert.equal(canShowAwards(two, { ...idle, playing: true }), false, '문제를 푸는 중')
  assert.equal(canShowAwards(two, { ...idle, writing: true }), false, '글을 쓰는 중')
  assert.equal(canShowAwards(two, idle), true, '나온 뒤')
  assert.ok(addAwards([], base(), every).length === 28, '한꺼번에 여러 개')
  assert.deepEqual(addAwards([], every, base()), [], '칭호가 줄어드는 변화는 알리지 않음')
}
console.log('OK 칭호 획득 창 조건')

// ── 백업·불러오기·초기화 ──
{
  const back = S.importJson(S.exportJson(every))!
  assert.deepEqual(back, every)
  assert.deepEqual([S.ownedTitles(back).size, S.goldBalance(back)], [28, S.goldBalance(every)], '백업에서 불러와도 칭호와 골드가 같음')
  // 처음 버전의 백업: 출석·선물 목록도, 겉 포장도 없다
  const first = { version: 1, completions: [c(ids[0], 0, 3)], dailyGoal: 3 }
  const old = S.importJson(JSON.stringify(first))!
  assert.deepEqual([old.completions, old.dailyGoal, S.ownedTitles(old).has('design-1')], [first.completions, 3, true])
  // 예전 인물 id로 남은 대화 기록도 자리로 센다
  assert.ok(has(S.importJson(JSON.stringify({ ...first, talks: ['jake', 'jiae', 'yeager'].map((to) => ({ ts: noon(0).getTime(), to, date: day(0) })) }))!, 'team-1'))
  const why = (t: string) => {
    const r = S.readBackup(t)
    assert.ok('why' in r, t.slice(0, 40))
    assert.equal(S.importJson(t), null)
    return r.why
  }
  assert.match(why('  \n'), /비어/)
  assert.match(why(S.exportJson(every).slice(0, -30)), /잘렸/)
  assert.match(why('안녕하세요'), /백업 내용이 아니/)
  for (const t of ['null', '[]', '3', '{}', '{"progress":null}', '{"version":2,"completions":[]}', '{"version":1,"completions":{}}']) assert.match(why(t), /이 앱의 백업이 아니/)
  for (const x of [{ completions: [null] }, { completions: [{ projectId: 'a' }] }, { attendance: 'x' }, { purchases: [{ item: 'a' }] }, { gifts: [3] }, { dailyGoal: null }, { mates: [] }]) assert.match(why(JSON.stringify({ ...first, ...x })), /손상/, JSON.stringify(x))

  S.saveProgress(every)
  const reset = { ...S.emptyProgress(), dailyGoal: every.dailyGoal }
  S.saveProgress(reset)
  const p = S.loadProgress()
  assert.deepEqual([S.ownedTitles(p).size, S.goldBalance(p), S.totalStars(p), p.completions.length, p.attendance ?? [], p.purchases ?? [], p.gifts ?? [], p.talks ?? [], p.mates, p.layout], [0, 0, 0, 0, [], [], [], [], undefined, undefined], '초기화 안내에 적은 것이 실제로 비워짐')
  assert.equal(S.totalStars({ ...base(), completions: [c(ids[0], 0, 1), c(ids[0], 1, 3), c(ids[1], 0, 2)] }), 5, '모은 별은 프로젝트마다 최고 별의 합')
}
console.log('OK 백업·불러오기·초기화')
