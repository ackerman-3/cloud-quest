// 학습 알림(아이폰 앱에서만): 앞으로 보낼 알림을 하루에 하나씩 미리 짜서 앱에 넘긴다. 규칙은 AI-GUIDE.md 60절.
// 알림을 보내는 순간에는 앱이 꺼져 있어 기록을 볼 수 없다. 그래서 앱을 열거나 기록이 바뀔 때마다 목록 전체를 새로 짠다.
import { useEffect, useSyncExternalStore } from 'react'
import { SEAT_IDS } from './data/mates'
import { REMINDERS, type Situation } from './data/reminders'
import { KEY_PREFIX, inExpoApp } from './env'
import { callApp } from './icloud'
import { matesOf, streak, today, type Progress } from './store'

/** 앱이 학습 알림을 할 수 있다고 알려 줄 때만 쓴다. 웹과 예전 앱에서는 아무것도 보이지 않고 보내지 않는다 */
export const hasReminder = () => inExpoApp() && (globalThis as { CQ_APP?: { reminder?: unknown } }).CQ_APP?.reminder === true

// ── 언제 어떤 글을 보낼지 ──
export const FIRST_HOUR = 6
export const LAST_HOUR = 23
/** 하루를 부르는 말과 고를 수 있는 시간 */
export const HOURS: [string, number[]][] = [
  ['아침', [6, 7, 8]],
  ['오전', [9, 10, 11]],
  ['낮', [12, 13, 14]],
  ['오후', [15, 16, 17]],
  ['저녁', [18, 19, 20]],
  ['밤', [21, 22, 23]],
]
const DEFAULT_HOUR = 20
/** 앱을 열지 않으면 마지막으로 연 다음 날부터 이만큼만 보내고 멈춘다 */
const DAYS = 7

/** 알림 하나. 시간대가 바뀌어도 그곳의 시계로 울리게 날짜와 시를 따로 넘긴다 */
export interface Reminder {
  id: string
  date: string // YYYY-MM-DD (기기 현지 날짜)
  hour: number
  title: string
  body: string
}

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** 날짜마다 하나씩 커지는 번호. 말하는 동료와 문구를 저장 없이 돌아가며 고르는 데 쓴다 */
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)

/** 문제를 푼 날: 프로젝트 완료와 다시 하기. 개념만 읽은 날은 기록이 없어 세지 않는다 */
const solvedDays = (p: Progress) => new Set([...p.completions, ...(p.practices ?? [])].map((x) => x.date))

/**
 * 그날의 상황. n은 그날 프로젝트를 완료하면 화면에 보일 연속 학습 일수(전날까지의 연속 + 1).
 * 연속은 화면과 같은 streak()로 세므로 다시 하기만 한 날은 이어지지 않는다
 */
export function situationOf(p: Progress, day: Date, solved = solvedDays(p)): { kind: Situation; n: number } {
  const ago = (n: number) => solved.has(today(addDays(day, -n)))
  const run = streak(p, day)
  const kind = !solved.size ? 'first' : run >= 2 ? 'streak' : ago(1) || ago(2) ? 'short' : 'long'
  return { kind, n: run + 1 }
}

/** 지금부터 보낼 알림: 오늘 것(시간이 남았고 오늘 아직 안 풀었을 때만)과 다음 날부터 7일. skip은 이미 알림이 나간 날 */
export function plan(p: Progress, hour: number, now = new Date(), skip?: string): Reminder[] {
  const solved = solvedDays(p)
  const mates = matesOf(p)
  const out: Reminder[] = []
  for (let i = 0; i <= DAYS; i++) {
    const day = addDays(now, i)
    const date = today(day)
    if (solved.has(date) || date === skip || (i === 0 && now.getHours() >= hour)) continue
    const no = dayNumber(day)
    const mate = mates[SEAT_IDS[no % SEAT_IDS.length]]
    const { kind, n } = situationOf(p, day, solved)
    const lines = REMINDERS[mate.persona][i === DAYS ? 'last' : kind]
    const body = lines[Math.floor(no / SEAT_IDS.length) % lines.length].replaceAll('{n}', String(n))
    out.push({ id: `study-${date}`, date, hour, title: mate.name, body })
  }
  return out
}

// ── 설정(이 기기에만 저장. 학습 기록과 백업에는 넣지 않는다) ──
export const REMINDER_KEY = KEY_PREFIX + 'cloud-quest-reminder-v1'
interface Setting {
  on: boolean
  hour: number
  /** 켜거나 시간을 바꾼 때 */
  since: number
  /** 이미 알림이 나간 날. 그날 시간을 늦춰도 두 번 보내지 않는다 */
  skip?: string
  /** 켤지 먼저 묻는 창(처음 한 번). wait 첫 프로젝트를 끝내고 홈을 기다림, done 물었거나 물을 필요가 없음 */
  ask?: 'wait' | 'done'
}
const hourOk = (h: unknown): h is number => Number.isInteger(h) && (h as number) >= FIRST_HOUR && (h as number) <= LAST_HOUR

export function loadSetting(): Setting {
  let s: Partial<Record<keyof Setting, unknown>> | null = null
  try {
    s = JSON.parse(localStorage.getItem(REMINDER_KEY) ?? 'null')
  } catch {
    /* 읽을 수 없으면 꺼진 것으로 본다 */
  }
  return {
    on: s?.on === true,
    hour: hourOk(s?.hour) ? s.hour : DEFAULT_HOUR,
    since: typeof s?.since === 'number' ? s.since : 0,
    skip: typeof s?.skip === 'string' ? s.skip : undefined,
    ask: s?.ask === 'wait' || s?.ask === 'done' ? s.ask : undefined,
  }
}
function saveSetting(s: Setting) {
  try {
    localStorage.setItem(REMINDER_KEY, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}
/** 설정을 바꾼다. 오늘 알림이 이미 나갔으면 그 사실을 적어 둔다 */
export function changed(s: Setting, to: Partial<Pick<Setting, 'on' | 'hour'>>, now = new Date()): Setting {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), s.hour).getTime()
  const sent = s.on && s.since < at && at <= now.getTime()
  const date = today(now)
  return { on: s.on, hour: s.hour, ...to, since: now.getTime(), skip: sent || s.skip === date ? date : undefined, ask: s.ask }
}

// ── 앱과 주고받기 ──
/** ask 아직 묻지 않음, allowed 허용, denied 막힘. null은 앱이 아직 답하지 않음 */
type Permission = 'ask' | 'allowed' | 'denied'
const readPermission = (v: unknown): Permission | null => (v === 'ask' || v === 'allowed' || v === 'denied' ? v : null)
const STATUS_MS = 5000
const ASK_MS = 60000

const state = { setting: loadSetting(), permission: null as Permission | null, busy: false, failed: false }
let latest: Progress | null = null
let sent = '' // 앱이 받았다고 답한 마지막 목록
let pushedOn = '' // 마지막으로 목록을 짠 날
let started = false // 앱을 연 뒤 처음 물어본 답을 받았는지

export interface ReminderView {
  /** blocked: 켰지만 기기 설정에서 막힘 */
  view: 'off' | 'on' | 'blocked'
  hour: number
  busy: boolean
  failed: boolean
}
const viewOf = (): ReminderView => {
  const { setting, permission, busy, failed } = state
  return { view: !setting.on || permission === 'ask' ? 'off' : permission === 'denied' ? 'blocked' : 'on', hour: setting.hour, busy, failed }
}
let shown = viewOf()
const watchers = new Set<() => void>()
const show = () => {
  shown = viewOf()
  watchers.forEach((f) => f())
}
const watch = (f: () => void) => {
  watchers.add(f)
  return () => void watchers.delete(f)
}
export const reminderView = () => shown
export const useReminder = () => useSyncExternalStore(watch, reminderView)

// ── 켤지 먼저 묻는 창: 첫 프로젝트를 끝낸 뒤 홈에서 한 번만. 언제 띄울지는 App.tsx ──
function setAsk(ask: 'wait' | 'done') {
  state.setting = { ...state.setting, ask }
  const saved = saveSetting(state.setting)
  show()
  return saved
}
/** 직접 켜거나 끈 적이 있거나, 아이폰이 이미 허용이나 거절을 받았으면 묻지 않는다 */
const decided = () => state.setting.on || state.setting.since > 0 || state.permission === 'allowed' || state.permission === 'denied'

/** 프로젝트를 끝냈을 때 부른다. before는 끝내기 전 기록. 이미 끝낸 프로젝트가 있던 사람에게는 묻지 않는다 */
export function askAfterFirst(before: Progress) {
  if (hasReminder() && !before.completions.length && !state.setting.ask && !decided()) setAsk('wait')
}
/** 이 사람에게는 더 묻지 않는다 */
export function neverAsk() {
  if (hasReminder() && state.setting.ask !== 'done') setAsk('done')
}
/** 지금 물어도 되는지. 아이폰이 아직 답하지 않았으면 기다린다 */
const askReady = () => hasReminder() && state.setting.ask === 'wait' && state.permission === 'ask' && !decided()
export const useAskReady = () => useSyncExternalStore(watch, askReady)
/** 창을 띄우기 바로 전에 물었다고 적는다. 적지 못하면 되풀이될 수 있어 띄우지 않는다 */
export const takeAsk = () => askReady() && setAsk('done')
/** 오늘 이미 풀었으면 오늘은 알림이 없다 */
export const solvedToday = () => !!latest && solvedDays(latest).has(today())
/** 묻는 창을 닫을 때: 그 창에서 보여 준 오류를 앱 정보까지 끌고 가지 않는다 */
export function forgetFailure() {
  if (!state.failed) return
  state.failed = false
  show()
}

const askStatus = async () => readPermission((await callApp('remind-status', {}, STATUS_MS)).permission)

/** 목록을 통째로 바꿔 넘긴다. 앱이 이미 가진 목록과 같으면 보내지 않는다(force면 늘 보냄) */
async function push(force = false): Promise<boolean> {
  if (!latest) return false
  const { setting, permission } = state
  // 허용됐는지 모르면 앱에 있는 목록을 그대로 둔다. 답을 받으면 다시 짠다
  if (setting.on && !permission) return false
  const now = new Date()
  pushedOn = today(now)
  const items = setting.on && permission === 'allowed' ? plan(latest, setting.hour, now, setting.skip) : []
  const text = JSON.stringify(items)
  if (!force && text === sent) return true
  sent = text
  const { ok } = await callApp('remind-set', { items }, STATUS_MS)
  if (!ok && sent === text) sent = ''
  return ok
}

/** 앱을 열거나 돌아왔을 때: 설정에서 허용을 바꿨을 수 있어 다시 묻고 목록을 새로 짠다 */
export async function appShown() {
  if (!hasReminder() || state.busy) return
  const permission = await askStatus()
  started = true
  if (state.busy) return // 기다리는 사이에 스위치를 눌렀다
  if (permission) state.permission = permission
  state.failed = false
  if (state.setting.ask === 'wait' && decided()) setAsk('done')
  show()
  await push(true)
}

/** 기록이나 동료가 바뀌었을 때. 앱이 앞서 답하지 않았으면 다시 묻는다 */
export async function recordChanged(p: Progress) {
  latest = p
  if (!hasReminder() || !started || state.busy) return
  if (state.setting.on && !state.permission) await appShown()
  else await push()
}

/** 앱을 나갈 때: 켜 둔 채 자정을 넘겼거나 전하지 못한 목록이 있으면 다시 짠다 */
export async function appHidden() {
  if (hasReminder() && started && !state.busy && (!sent || pushedOn !== today())) await push()
}

/** 설정을 바꾸고 앱에 전한다. 앱이 답하지 않거나 저장할 수 없으면 바꾸기 전으로 되돌린다 */
async function change(to: Partial<Pick<Setting, 'on' | 'hour'>>, ready: () => Promise<boolean>) {
  if (!hasReminder() || state.busy) return
  const before = state.setting
  state.busy = true
  state.failed = false
  show()
  let ok = await ready()
  if (ok) {
    state.setting = changed(before, to)
    ok = saveSetting(state.setting) && (await push(true))
  }
  if (!ok) {
    state.setting = before
    saveSetting(before)
    state.failed = true
  }
  state.busy = false
  show()
  void push(!ok) // 기다리는 사이 바뀐 기록을 마저 전한다
}

/** 켤 때만 알림을 허용할지 묻는다. 거절해도 켠 것으로 적어 두어, 설정에서 허용하고 돌아오면 바로 켜진다 */
export const turnReminder = (on: boolean) =>
  change({ on }, async () => {
    if (!on) return true
    const answer = readPermission((await callApp('remind-ask', {}, ASK_MS)).permission) ?? (await askStatus())
    if (answer) state.permission = answer
    return answer === 'allowed' || answer === 'denied'
  })
export const setReminderHour = (hour: number) => change({ hour }, async () => hourOk(hour))

export async function openReminderSettings() {
  const { ok } = await callApp('remind-settings', {}, STATUS_MS)
  state.failed = !ok
  show()
}

/** App이 한 번 부른다. 기록이나 동료가 바뀔 때, 앱을 열거나 돌아올 때 알림을 다시 짠다 */
export function useReminderSync(progress: Progress) {
  useEffect(() => {
    void recordChanged(progress)
  }, [progress])
  useEffect(() => {
    if (!hasReminder()) return
    void appShown()
    const onVis = () => void (document.visibilityState === 'visible' ? appShown() : appHidden())
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
}
