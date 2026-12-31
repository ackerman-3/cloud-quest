// 학습 알림: 날마다 보낼 목록, 상황별 문구, 이 기기에만 두는 설정, 아이폰 앱과 주고받기(가짜 앱)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mock } from 'node:test'

const storage = new Map<string, string>()
let blocked = false // 저장 공간을 쓸 수 없음
type Msg = { type: string; id: number; op: string; items?: Item[] }
type Item = { id: string; date: string; hour: number; title: string; body: string }
const sent: Msg[] = []
let permission: unknown = 'ask'
let answer: unknown = 'allowed' // 허용 창에서 고를 답
let silent: string[] = [] // 답하지 않는 일
const win = new EventTarget()
const shell = {
  postMessage: (t: string) => {
    const m = JSON.parse(t) as Msg
    sent.push(m)
    if (silent.includes(m.op)) return
    if (m.op === 'remind-ask' && permission === 'ask') permission = answer
    const detail = { id: m.id, ok: true, ...(m.op === 'remind-ask' || m.op === 'remind-status' ? { permission } : {}) }
    queueMicrotask(() => win.dispatchEvent(Object.assign(new Event('cq-native'), { detail })))
  },
}
const realTimeout = setTimeout
Object.assign(globalThis, {
  location: { pathname: '/cloud-quest/', protocol: 'https:' },
  window: win,
  localStorage: {
    getItem: (k: string) => {
      if (blocked) throw new Error('막힘')
      return storage.get(k) ?? null
    },
    setItem: (k: string, v: string) => {
      if (blocked) throw new Error('막힘')
      storage.set(k, String(v))
    },
    removeItem: (k: string) => void storage.delete(k),
  },
  // 답을 기다리는 시간(5초, 60초)을 줄인다
  setTimeout: (f: () => void, ms = 0) => realTimeout(f, ms / 500),
})
const at = (s: string) => new Date(s) // 시간대 표시가 없으면 기기 현지 시각
const clock = (s: string) => {
  mock.timers.reset()
  mock.timers.enable({ apis: ['Date'], now: at(s) })
}
clock('2026-12-28T10:00')

const R = await import('../src/reminder')
const S = await import('../src/store')
const { REMINDERS } = await import('../src/data/reminders')
const { CHEERS, HOME_CHEERS } = await import('../src/data/cheers')
const { PERSONAS, SEAT_IDS, defaultMate } = await import('../src/data/mates')
type Progress = ReturnType<typeof S.emptyProgress>

/** done: 완료한 날, again: 다시 하기만 한 날 */
const record = (done: string[], again: string[] = []): Progress => ({
  ...S.emptyProgress(),
  completions: done.map((date) => ({ projectId: 'flower', date, ts: at(`${date}T12:00`).getTime(), stars: 3, peeked: false, counted: true, review: false })),
  practices: again.map((date) => ({ projectId: 'flower', kind: 'quiz' as const, date, ts: at(`${date}T12:00`).getTime(), peeked: false, counted: true })),
})
const kindOf = (body: string) => {
  for (const p of Object.values(REMINDERS)) for (const [k, list] of Object.entries(p)) for (const t of list) {
    const [a, b] = t.split('{n}')
    if (b === undefined ? body === t : body.startsWith(a) && body.endsWith(b) && /^\d+$/.test(body.slice(a.length, body.length - b.length))) return k
  }
  throw new Error(`모르는 문구: ${body}`)
}
const plan = (p: Progress, now: string, hour = 20, skip?: string) => R.plan(p, hour, at(now), skip)
const dates = (l: Item[]) => l.map((x) => x.date)
const kinds = (l: Item[]) => l.map((x) => kindOf(x.body)).join(' ')
const number = (l: Item[]) => Number(/\d+/.exec(l[0].body)?.[0])

// ── 문구 ──
{
  assert.deepEqual(Object.keys(REMINDERS).sort(), PERSONAS.map((x) => x.id).sort())
  const all = Object.values(REMINDERS).flatMap((p) => Object.values(p).flat())
  assert.equal(all.length, 120)
  assert.equal(new Set([...all, ...Object.values(CHEERS).flat(), ...Object.values(HOME_CHEERS).flat().map(([t]) => t)]).size, 120 + 156, '앱의 다른 한마디와 겹치지 않음')
  for (const [id, p] of Object.entries(REMINDERS)) {
    assert.deepEqual([p.streak.length, p.short.length, p.long.length, p.last.length, p.first.length], [2, 3, 2, 1, 2], id)
    for (const [k, list] of Object.entries(p)) for (const t of list) {
      assert.equal(t.split('{n}').length - 1, k === 'streak' ? 1 : 0, `연속 문구에만 숫자가 하나: ${t}`)
      assert.ok(!/[—–\n]|\p{Extended_Pictographic}/u.test(t) && t === t.trim(), t)
    }
  }
  console.log('OK 문구 120개')
}

// ── 날짜 ──
{
  const none = S.emptyProgress()
  const l = plan(none, '2026-12-28T10:00')
  assert.deepEqual(dates(l), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'], '오늘과 다음 7일, 해가 바뀌어도')
  assert.ok(l.every((x) => x.hour === 20 && x.id === `study-${x.date}`))
  assert.equal(new Set(dates(l)).size, l.length, '하루에 하나')
  assert.equal(dates(plan(none, '2026-12-28T19:59:59'))[0], '2026-12-28')
  assert.equal(dates(plan(none, '2026-12-28T20:00:00'))[0], '2026-12-29', '정각이 되면 오늘 것은 끝')
  assert.equal(plan(none, '2026-12-28T20:00').length, 7)
  assert.equal(dates(plan(none, '2026-12-28T22:59', 23))[0], '2026-12-28', '밤 11시')
  assert.equal(dates(plan(none, '2026-12-28T23:00', 23))[0], '2026-12-29')
  assert.equal(dates(plan(none, '2026-12-28T23:59:59', 23)).at(-1), '2027-01-04')
  assert.deepEqual([dates(plan(none, '2026-12-29T00:00', 23))[0], dates(plan(none, '2026-12-29T00:00', 23)).at(-1)], ['2026-12-29', '2027-01-05'], '자정이 지나면 하루 밀림')
  assert.deepEqual(dates(plan(none, '2028-02-26T10:00')).slice(2, 5), ['2028-02-28', '2028-02-29', '2028-03-01'], '윤년')
  assert.deepEqual(dates(plan(none, '2027-02-27T10:00')).slice(0, 3), ['2027-02-27', '2027-02-28', '2027-03-01'], '달이 바뀜')
  for (const p of [record(['2026-12-28']), record([], ['2026-12-28'])]) assert.equal(dates(plan(p, '2026-12-28T10:00'))[0], '2026-12-29', '오늘 완료나 다시 하기를 했으면 오늘은 없음')
  assert.equal(dates(plan(none, '2026-12-28T10:00', 22, '2026-12-28'))[0], '2026-12-29', '이미 나간 날은 건너뜀')
  console.log('OK 날짜: 오늘 것, 7일, 달과 해, 자정, 밤 11시')
}

// ── 시간대 ── 날짜는 늘 그때 기기가 있는 곳의 달력으로 센다
{
  const home = process.env.TZ
  const moment = Date.UTC(2026, 11, 28, 14, 30) // 서울 28일 23:30, 오클랜드 29일 03:30, 로스앤젤레스 28일 06:30
  const first: Record<string, string> = { 'Asia/Seoul': '2026-12-29', 'Pacific/Auckland': '2026-12-29', 'America/Los_Angeles': '2026-12-28' }
  for (const [zone, date] of Object.entries(first)) {
    process.env.TZ = zone
    const now = new Date(moment)
    const l = R.plan(S.emptyProgress(), 20, now)
    assert.equal(l[0].date, date, zone)
    assert.equal(new Set(dates(l)).size, l.length, '옮겨 가도 하루에 하나')
    // 서울에서 28일에 풀고 옮겨 감: 그곳도 28일이면 28일에는 보내지 않는다
    assert.equal(R.plan(record(['2026-12-28']), 20, now)[0].date, '2026-12-29', zone)
  }
  // 여름 시간이 끝나는 날(하루가 25시간)에도 날짜를 건너뛰거나 되풀이하지 않는다
  process.env.TZ = 'America/Los_Angeles'
  assert.deepEqual(dates(R.plan(S.emptyProgress(), 20, new Date(2026, 9, 31, 10))).slice(0, 3), ['2026-10-31', '2026-11-01', '2026-11-02'])
  if (home === undefined) delete process.env.TZ
  else process.env.TZ = home
  console.log('OK 시간대: 옮겨 간 곳의 날짜, 하루에 하나')
}

// ── 상황 ──
{
  const now = '2026-12-28T10:00'
  assert.equal(kinds(plan(S.emptyProgress(), now)), 'first first first first first first first last')
  assert.equal(kinds(plan({ ...S.emptyProgress(), attendance: ['2026-12-27'] }, now)).split(' ')[0], 'first', '출석만으로는 푼 것이 아님')
  assert.equal(kinds(plan(record(['2026-12-28']), now)), 'short short long long long long last')
  assert.equal(kinds(plan(record(['2026-12-27']), now)), 'short short long long long long long last', '하루만 풀었으면 연속이 아님')
  assert.equal(kinds(plan(record(['2026-12-26']), now)), 'short long long long long long long last')
  assert.equal(kinds(plan(record(['2026-12-25']), now)), 'long long long long long long long last')
  assert.equal(kinds(plan(record([], ['2026-12-27']), now)), 'short short long long long long long last', '다시 하기도 마지막으로 푼 날')
  assert.equal(kinds(plan(record(['2026-12-26', '2026-12-27']), now)), 'streak short long long long long long last')
  assert.equal(number(plan(record(['2026-12-26', '2026-12-27']), now)), 3, '가장 작은 숫자는 3')
  const mon = ['2026-12-21', '2026-12-22', '2026-12-23']
  assert.equal(number(plan(record(mon), '2026-12-24T10:00')), 4, '월화수를 풀고 목요일에는 4')
  assert.equal(number(plan(record(mon), '2026-12-23T21:00')), 4, '수요일에 미리 짜 두어도 목요일 것은 4')
  assert.equal(number(plan(record(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']), '2026-12-03T10:00')), 5, '달이 바뀌어도 이어짐')
  assert.equal(number(plan(record(['2026-12-30', '2026-12-31', '2027-01-01']), '2027-01-02T10:00')), 4, '해가 바뀌어도 이어짐')
  assert.equal(number(plan(record(['2026-12-26', '2026-12-27', '2026-12-27']), now)), 3, '하루에 여러 번 풀어도 하루')
  // 다시 하기만 한 날은 화면의 연속 학습에 들지 않는다. 숫자가 어긋나지 않게 연속 문구를 쓰지 않는다
  assert.equal(kinds(plan(record(['2026-12-25', '2026-12-26'], ['2026-12-27']), now)).split(' ')[0], 'short')
  console.log('OK 상황: 처음, 연속, 1~2일, 오래, 마지막')
}

// ── 연속 숫자 = 그날 완료하면 화면에 보이는 숫자 ──
{
  let checked = 0
  for (const days of [2, 3, 9, 40]) for (const today of ['2026-12-28', '2027-01-01', '2028-03-01']) {
    const done = Array.from({ length: days }, (_, i) => {
      const d = at(`${today}T12:00`)
      d.setDate(d.getDate() - 1 - i)
      return S.today(d)
    })
    clock(`${today}T19:00`)
    const p = record(done)
    const n = number(R.plan(p, 20))
    assert.equal(S.streak(p), days, '알림이 올 때 화면은 전날까지의 연속')
    const after = S.recordCompletion(p, 'flower', 3, false).next
    assert.equal(S.streak(after), n, '그날 완료하면 같은 숫자')
    assert.ok(R.plan(after, 20)[0].date > today)
    // 다시 하기만 하면 알림은 멈추지만 연속은 늘지 않는다(앱의 원래 규칙)
    const again = S.recordPractice(p, 'flower', 'quiz', false).next
    assert.equal(S.streak(again), n - 1)
    assert.ok(R.plan(again, 20)[0].date > today)
    checked++
  }
  assert.equal(checked, 12)
  clock('2026-12-28T10:00')
  console.log('OK 연속 숫자가 그날 완료한 뒤의 화면과 같음')
}

// ── 말하는 동료와 문구 고르기 ──
{
  const p: Progress = { ...record(['2026-12-01']), mates: { senior: { ...defaultMate('senior'), name: '김선배', persona: 'jiae' } } }
  const mates = S.matesOf(p)
  for (let i = 0; i < 400; i++) {
    const now = at('2026-12-28T10:00')
    now.setDate(now.getDate() + i)
    const l = R.plan(p, 20, now)
    const seats = l.map((x) => SEAT_IDS.find((s) => mates[s].name === x.title)!)
    for (let k = 1; k < seats.length; k++) assert.equal(SEAT_IDS.indexOf(seats[k]), (SEAT_IDS.indexOf(seats[k - 1]) + 1) % 3, '팀장, 선배, 동기 순서')
    l.forEach((x, k) => assert.ok(REMINDERS[mates[seats[k]].persona][kindOf(x.body) as 'long'].includes(x.body), '그 자리 성격의 문구'))
    for (const q of [p, S.emptyProgress(), record([S.today(now)])]) {
      const week = R.plan(q, 20, now).filter((x) => x.date !== S.today(now)).map((x) => x.body)
      assert.equal(week.length, 7)
      assert.equal(new Set(week).size, 7, '앱을 안 연 7일 동안 같은 말 없음')
    }
    assert.deepEqual(R.plan(p, 20, now), l, '같은 날 다시 짜도 같은 목록')
  }
  assert.ok(R.plan(p, 20, at('2026-12-28T10:00')).some((x) => x.title === '김선배'))
  console.log('OK 동료 차례와 되풀이하지 않는 문구')
}

// ── 설정 읽기 ──
{
  const read = (v: string | null) => {
    if (v === null) storage.delete(R.REMINDER_KEY)
    else storage.set(R.REMINDER_KEY, v)
    const { on, hour } = R.loadSetting()
    return [on, hour]
  }
  for (const bad of [null, '', '{', 'null', '1', '[]', '"on"', '{"on":"true"}', '{"on":1,"hour":"9"}']) assert.deepEqual(read(bad), [false, 20], String(bad))
  for (const hour of [5, 24, 7.5, -1, null, '9']) assert.deepEqual(read(JSON.stringify({ on: true, hour })), [true, 20])
  for (const hour of [6, 23]) assert.deepEqual(read(JSON.stringify({ on: true, hour })), [true, hour])
  blocked = true
  assert.deepEqual([R.loadSetting().on, R.loadSetting().hour], [false, 20], '저장 공간이 막혀도 열림')
  blocked = false
  storage.clear()
  // 오늘 알림이 나간 뒤 시간을 늦춰도 두 번 보내지 않는다
  const s = { on: true, hour: 20, since: at('2026-12-27T09:00').getTime() }
  assert.equal(R.changed(s, { hour: 22 }, at('2026-12-28T20:30')).skip, '2026-12-28')
  assert.equal(R.changed(s, { hour: 22 }, at('2026-12-28T19:30')).skip, undefined)
  const off = R.changed(s, { on: false }, at('2026-12-28T20:30'))
  const on = R.changed(off, { on: true }, at('2026-12-28T20:31'))
  assert.equal(R.changed(on, { hour: 22 }, at('2026-12-28T20:32')).skip, '2026-12-28', '껐다 켜도')
  assert.equal(R.changed(on, { hour: 22 }, at('2026-12-29T10:00')).skip, undefined, '다음 날에는 풀림')
  const fresh = R.changed({ on: false, hour: 20, since: 0 }, { on: true }, at('2026-12-28T20:30'))
  assert.equal(R.changed(fresh, { hour: 22 }, at('2026-12-28T20:31')).skip, undefined, '정각이 지난 뒤 처음 켰으면 오늘 늦은 시간에 받을 수 있음')
  console.log('OK 설정: 깨진 값, 막힌 저장 공간, 하루 한 번')
}

// ── 앱과 주고받기 ──
const p = record(['2026-12-27'])
S.saveProgress(p)
const saved = storage.get(S.PROGRESS_KEY)
const ops = () => sent.splice(0).map((m) => m.op)
const lastItems = () => sent.filter((m) => m.op === 'remind-set').at(-1)?.items
{
  // 웹과 예전 앱: 아무것도 보내지 않는다
  for (const [app, rn] of [[undefined, undefined], [{ reminder: true }, undefined], [{ icloud: true, bundled: true }, shell], [{ reminder: 'yes' }, shell]]) {
    Object.assign(globalThis, { CQ_APP: app, ReactNativeWebView: rn })
    assert.ok(!R.hasReminder())
    await R.appShown()
    await R.recordChanged(p)
    await R.appHidden()
    await R.turnReminder(true)
    await R.setReminderHour(9)
  }
  assert.equal(sent.length, 0)
  assert.ok(!storage.has(R.REMINDER_KEY))
  console.log('OK 웹과 예전 앱에서는 보내지도 저장하지도 않음')
}
Object.assign(globalThis, { CQ_APP: { bundled: true, reminder: true }, ReactNativeWebView: shell })
{
  await R.recordChanged(p)
  await R.appShown()
  assert.deepEqual(sent.map((m) => m.op), ['remind-status', 'remind-set'])
  assert.deepEqual(lastItems(), [], '꺼져 있으면 빈 목록')
  assert.ok(!ops().includes('remind-ask'), '열 때는 허용을 묻지 않음')
  assert.equal(R.reminderView().view, 'off')

  await R.turnReminder(true)
  assert.deepEqual(sent.map((m) => m.op), ['remind-ask', 'remind-set'])
  assert.deepEqual(lastItems(), R.plan(p, 20))
  assert.ok(sent.every((m) => m.type === 'native' && typeof m.id === 'number'))
  assert.equal(R.reminderView().view, 'on')
  sent.length = 0

  await R.recordChanged({ ...p, dailyGoal: 3 })
  assert.equal(sent.length, 0, '목록이 같으면 다시 보내지 않음')
  const solved = S.recordPractice(p, 'flower', 'design', false).next
  await R.recordChanged(solved)
  assert.equal(lastItems()![0].date, '2026-12-29', '풀면 바로 오늘 것을 뺌')
  const named: Progress = { ...solved, mates: { peer: { ...defaultMate('peer'), name: '새이름', persona: 'peer' } } }
  await R.recordChanged(named)
  assert.ok(lastItems()!.some((x) => x.title === '새이름'), '동료를 바꾸면 바로 반영')
  await R.recordChanged(p)
  sent.length = 0

  await R.setReminderHour(23)
  assert.ok(lastItems()!.every((x) => x.hour === 23) && lastItems()!.length === 8)
  await R.setReminderHour(5)
  assert.deepEqual([R.reminderView().hour, R.reminderView().failed], [23, true], '없는 시간은 받지 않음')
  sent.length = 0

  // 자정을 넘긴 채 나가기, 다음 날 돌아오기
  await R.appHidden()
  assert.equal(sent.length, 0)
  clock('2026-12-29T00:10')
  await R.appHidden()
  assert.equal(lastItems()!.at(-1)!.date, '2027-01-05')
  sent.length = 0
  await R.appShown()
  assert.deepEqual(ops(), ['remind-status', 'remind-set'], '돌아오면 늘 다시 짬')
  clock('2026-12-28T10:00')
  console.log('OK 켜기, 기록과 동료와 시간이 바뀔 때, 자정')
}
{
  // 설정에서 허용을 끄고, 다시 켜고 돌아오기
  permission = 'denied'
  await R.appShown()
  assert.equal(R.reminderView().view, 'blocked')
  assert.deepEqual(lastItems(), [])
  sent.length = 0
  await R.openReminderSettings()
  assert.deepEqual(ops(), ['remind-settings'])
  permission = 'allowed'
  await R.appShown()
  assert.equal(R.reminderView().view, 'on', '허용하고 돌아오면 바로 켜짐')
  assert.equal(lastItems()!.length, 8)
  // 앱을 다시 깔아 허용이 처음으로 돌아가면, 묻지 않고 꺼진 것으로 보여 준다
  permission = 'ask'
  sent.length = 0
  await R.appShown()
  assert.equal(R.reminderView().view, 'off')
  assert.ok(!ops().includes('remind-ask'))
  // 거절
  answer = 'denied'
  await R.turnReminder(true)
  assert.equal(R.reminderView().view, 'blocked')
  assert.deepEqual(lastItems(), [])
  permission = 'allowed'
  await R.appShown()
  await R.turnReminder(false)
  assert.equal(R.reminderView().view, 'off')
  assert.deepEqual(lastItems(), [], '끄면 빈 목록')
  assert.equal(R.loadSetting().on, false)
  assert.equal(R.loadSetting().hour, 23, '시간은 기억함')
  console.log('OK 거절, 설정에서 끄고 켜기, 끄기')
}
{
  // 앱이 답하지 않거나 저장할 수 없으면 바꾸기 전으로 되돌린다
  permission = 'ask'
  answer = 'allowed'
  silent = ['remind-ask', 'remind-status']
  await R.turnReminder(true)
  assert.deepEqual([R.reminderView().view, R.reminderView().failed, R.loadSetting().on], ['off', true, false])
  silent = ['remind-set']
  await R.turnReminder(true)
  assert.deepEqual([R.reminderView().view, R.reminderView().failed, R.loadSetting().on], ['off', true, false])
  silent = []
  await R.turnReminder(true)
  assert.deepEqual([R.reminderView().view, R.reminderView().failed], ['on', false])
  silent = ['remind-set']
  await R.turnReminder(false)
  assert.deepEqual([R.reminderView().view, R.loadSetting().on], ['on', true], '끄지 못했으면 켜진 것으로 보임')
  silent = []
  blocked = true
  await R.turnReminder(false)
  assert.deepEqual([R.reminderView().view, R.reminderView().failed], ['on', true])
  blocked = false
  // 풀었는데 앱이 답하지 않았으면 나갈 때 다시 보낸다
  silent = ['remind-set']
  await R.recordChanged(S.recordCompletion(p, 'flower', 3, false).next)
  silent = []
  sent.length = 0
  await R.appHidden()
  assert.equal(lastItems()![0].date, '2026-12-29')
  // 연달아 눌러도 한 번만
  sent.length = 0
  await Promise.all([R.turnReminder(false), R.turnReminder(false), R.setReminderHour(9)])
  assert.deepEqual(ops(), ['remind-set'])
  console.log('OK 앱이 답하지 않음, 저장 실패, 연달아 누르기')
}
{
  assert.equal(storage.get(S.PROGRESS_KEY), saved, '학습 기록은 글자 하나도 바뀌지 않음')
  assert.deepEqual([...storage.keys()].sort(), [S.PROGRESS_KEY, R.REMINDER_KEY].sort())
  assert.ok(!S.exportJson(p).includes('reminder'), '백업에 들어가지 않음')
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8')
  assert.match(app, /const working = view\.v === 'play' \|\| \(view\.v === 'board' && writing\)/)
  assert.match(app, /if \(!working\) goTab\('home'\)/)
  assert.match(readFileSync(new URL('../src/components/AppInfo.tsx', import.meta.url), 'utf8'), /\{hasReminder\(\) && <ReminderSettings/)
  console.log('OK 기록과 백업은 그대로, 풀거나 쓰는 중에는 홈으로 옮기지 않음')
}

// ── 첫 프로젝트를 끝낸 뒤 한 번 묻는 창 ── 앱을 다시 켜는 것은 모듈을 새로 읽는 것으로 흉내 낸다
{
  let n = 0
  const launch = async (q: Progress) => {
    const A = (await import(`../src/reminder?launch=${++n}`)) as typeof R
    await A.recordChanged(q)
    await A.appShown()
    return A
  }
  const none = S.emptyProgress()
  const one = S.recordCompletion(none, 'flower-shop', 3, false).next
  const askOf = () => JSON.parse(storage.get(R.REMINDER_KEY) ?? '{}').ask
  const start = async (q = none, status: unknown = 'ask', set?: object) => {
    storage.clear()
    if (set) storage.set(R.REMINDER_KEY, JSON.stringify(set))
    permission = status
    answer = 'allowed'
    const A = await launch(q)
    sent.length = 0
    return A
  }

  // 첫 완료 뒤 한 번, "알림 받기"를 누르고 허용
  let A = await start()
  assert.ok(!A.takeAsk(), '끝낸 것이 없으면 묻지 않음')
  A.askAfterFirst(none)
  await A.recordChanged(one)
  assert.ok(!ops().includes('remind-ask'), '창을 띄우는 것만으로는 허용을 요청하지 않음')
  assert.equal(askOf(), 'wait')
  assert.ok(A.takeAsk())
  assert.equal(askOf(), 'done', '띄우기 전에 물었다고 적음')
  assert.ok(!A.takeAsk(), '두 번 묻지 않음')
  assert.ok(A.solvedToday())
  await A.turnReminder(true)
  assert.deepEqual([sent[0].op, A.reminderView().view, A.reminderView().hour], ['remind-ask', 'on', 20])
  assert.deepEqual([lastItems()![0].date, lastItems()![0].hour], ['2026-12-29', 20], '오늘 풀었으므로 내일부터')
  assert.equal(askOf(), 'done', '설정을 바꿔도 물은 기록이 남음')
  await A.setReminderHour(9)
  await A.turnReminder(false)
  assert.equal(askOf(), 'done')
  A = await launch(one)
  assert.ok(!A.takeAsk())

  // 나중에: 다시 켜도, 다음 프로젝트를 끝내도 묻지 않는다. 앱 정보에서는 켤 수 있다
  A = await start()
  A.askAfterFirst(none)
  assert.ok(A.takeAsk())
  A = await launch(one)
  A.askAfterFirst(one)
  A.askAfterFirst(none)
  assert.ok(!A.takeAsk())
  assert.deepEqual([A.loadSetting().on, ops().includes('remind-ask')], [false, false])
  await A.turnReminder(true)
  assert.equal(A.reminderView().view, 'on')

  // 거절: 예약은 없고 다시 묻지 않는다. 설정에서 허용하고 돌아오면 켜진다
  A = await start()
  A.askAfterFirst(none)
  assert.ok(A.takeAsk())
  answer = 'denied'
  await A.turnReminder(true)
  assert.deepEqual([A.reminderView().view, lastItems()], ['blocked', []])
  A = await launch(one)
  assert.ok(!A.takeAsk() && A.reminderView().view === 'blocked')
  permission = 'allowed'
  await A.appShown()
  assert.equal(A.reminderView().view, 'on')

  // 다음 프로젝트로 넘어가거나 앱을 껐다 켜도, 아직 안 물었으면 다음에 홈에 왔을 때 묻는다
  A = await start()
  A.askAfterFirst(none)
  const two = S.recordCompletion(one, 'publisher', 3, false).next
  A.askAfterFirst(one)
  await A.recordChanged(two)
  A = await launch(two)
  assert.ok(A.takeAsk())
  assert.ok(!(await launch(two)).takeAsk())

  // 이미 결정한 사람, 기존 사용자, 초기화한 사람
  for (const [name, status, set] of [
    ['아이폰에서 허용함', 'allowed', undefined],
    ['아이폰에서 거절함', 'denied', undefined],
    ['이미 켬', 'allowed', { on: true, hour: 21, since: 1 }],
    ['켰다가 끔', 'ask', { on: false, hour: 20, since: 1 }],
  ] as const) {
    A = await start(none, status, set)
    const kept = storage.get(R.REMINDER_KEY)
    A.askAfterFirst(none)
    assert.ok(!A.takeAsk(), name)
    assert.equal(storage.get(R.REMINDER_KEY), kept, name)
  }
  A = await start(one)
  A.askAfterFirst(one)
  assert.ok(!A.takeAsk() && !storage.has(R.REMINDER_KEY), '업데이트한 기존 사용자에게는 묻지도 적지도 않음')
  A.neverAsk()
  A.askAfterFirst(none)
  assert.ok(!A.takeAsk(), '초기화한 뒤의 첫 완료')

  // 기다리는 사이 기기 설정에서 정했으면 묻지 않은 채로 끝낸다
  A = await start()
  A.askAfterFirst(none)
  permission = 'denied'
  await A.appShown()
  assert.equal(askOf(), 'done')
  permission = 'ask'
  await A.appShown()
  assert.ok(!A.takeAsk())

  // 아이폰이 아직 답하지 않았으면 기다렸다가 묻는다
  silent = ['remind-status']
  A = await start()
  A.askAfterFirst(none)
  assert.ok(!A.takeAsk())
  silent = []
  await A.appShown()
  assert.ok(A.takeAsk())

  // 물었다고 적을 수 없으면 띄우지 않는다
  A = await start()
  A.askAfterFirst(none)
  blocked = true
  assert.ok(!A.takeAsk())
  blocked = false
  assert.ok(!A.takeAsk())

  // 웹과 예전 앱
  A = await start()
  for (const app of [undefined, { bundled: true }]) {
    Object.assign(globalThis, { CQ_APP: app })
    A.askAfterFirst(none)
    A.neverAsk()
    assert.ok(!A.takeAsk() && !storage.has(R.REMINDER_KEY))
  }
  assert.deepEqual(Object.keys(one).sort(), Object.keys(S.recordCompletion(none, 'flower-shop', 3, false).next).sort())
  assert.ok(!S.exportJson(one).includes('"ask"'), '학습 기록과 백업에는 넣지 않음')
  console.log('OK 처음 한 번 묻기: 허용, 나중에, 거절, 다시 켜기, 다음 프로젝트, 이미 결정함, 기존 사용자')
}
mock.timers.reset()
