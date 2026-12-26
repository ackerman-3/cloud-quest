import { PROJECTS, LEVELS } from './data/projects'
import { KEY_PREFIX } from './env'
import { ATTEND_GOLD, BONDS, FRIENDS, LEVEL_GOLD, PRACTICE_PEEK_RATE, PRACTICE_RATE, PROJECT_POINTS, REVIEW_RATE, STAR_BONUS, TALK_POINTS } from './data/rewards'
import { DEFAULT_PLACED, FURNITURE, GIFT_KINDS_NEED, MEMENTOS, SLOTS } from './data/office'
import { DESK, DESK_ID, isHost, isMate, layoutFromLegacy, MATE_PREFIX, type Layout, type Place } from './data/officeLayout'
import type { Design } from './types'
import { TITLES, type Title, type TitleCount } from './data/titles'
import type { SeatId } from './data/cast'
import { buildMates, SEAT_IDS, type Mate, type Mates } from './data/mates'
import { seatOf } from './data/personaSeats'
import { DEFAULT_TEAM, LEGACY_TEAM } from './data/team'
import { cleanBackup, dayOk } from './backupCheck'

// ⚠️ 저장 키 이름과 형식을 바꾸면 기존 기록이 사라질 수 있습니다.
export const PROGRESS_KEY = KEY_PREFIX + 'cloud-quest-progress-v1'
export const SESSION_KEY = KEY_PREFIX + 'cloud-quest-session-v1'

export interface Completion {
  projectId: string
  date: string // YYYY-MM-DD (기기 현지 날짜)
  ts: number
  stars: number
  peeked: boolean // 정답·해설을 본 적 있음
  counted: boolean // 오늘 완료 수에 반영됐는지 (같은 날 같은 프로젝트는 1회만)
  review: boolean // 이전 날짜에 이미 완료한 프로젝트를 다시 한 것
}

export interface Progress {
  version: 1
  completions: Completion[]
  dailyGoal: number
  lastBackup?: number
  /** 출석한 날짜(YYYY-MM-DD). 하루 첫 접속마다 골드 지급 */
  attendance?: string[]
  /** 간식 나누기 기록(예전 '선물'). 골드 사용·팀워크 계산의 근거 */
  gifts?: GiftLog[]
  /** 사무실: 동료와 이야기한 기록(동료별 하루 첫 대화만 팀워크 반영) */
  talks?: TalkLog[]
  /** 사무실: 가구 구매 기록 */
  purchases?: PurchaseLog[]
  /** 사무실: 자리별 배치(자리 id → 가구·기념품 id, null은 비움). 없는 자리는 기본 배치 */
  placed?: Record<string, string | null>
  /** 사무실 자유 배치(2026-12~): 물건 id → 위치. 없으면 예전 placed 기록에서 만든다. 여기 없는 보유 물건은 보관함에 있다 */
  layout?: Layout
  /** 배치 형식 판. 2부터는 업무 책상도 저장되고(없으면 보관한 것), 3부터는 동료 위치를 자리 id(lead·senior·peer)로 저장한다 */
  layoutVer?: number
  /** 예전 동료 에피소드를 본 기록. 에피소드는 2026-12-16에 없앴고, 화면에서는 쓰지 않지만 기록은 지우지 않는다 */
  seenEpisodes?: string[]
  /** 클리어한 프로젝트의 퀴즈·구성도만 다시 한 기록(완료 수·별·승급에는 반영 안 함) */
  practices?: Practice[]
  /** 예전 팀 선택(성격 id 3개). 옛 배치에서 누구 위치를 이어받을지 정할 때만 쓴다 */
  team?: string[]
  /** 동료 꾸미기: 자리별 이름·성별·성격·외모. 꾸민 자리만 저장한다 */
  mates?: Partial<Record<SeatId, Mate>>
  /** 처음 쓴 날(YYYY-MM-DD). 2026-12-26 판부터 늘 적으므로, 없으면 그 전에 만든 기록이다 */
  firstDay?: string
  /** firstDay가 생기기 전부터 쓰던 사람. 새 사용자에게 숨긴 머리와 소품도 고를 수 있다(data/extras.ts) */
  early?: true
}

export type PracticeKind = 'quiz' | 'design'

export interface Practice {
  projectId: string
  kind: PracticeKind
  date: string
  ts: number
  peeked: boolean
  counted: boolean // 같은 날 같은 프로젝트·같은 종류는 1회만 보상
}

export interface TalkLog {
  ts: number
  to: string
  date: string
}

export interface PurchaseLog {
  ts: number
  item: string
  cost: number
}

export interface GiftLog {
  ts: number
  to: string // 캐릭터 id
  item: string // 선물 id
  cost: number
  points: number
}

export interface Session {
  projectId: string
  step: number
  design: Design
  peeked: boolean
  simRuns: number
  savedAt: number
}

const empty = (): Progress => ({ version: 1, completions: [], dailyGoal: 2, team: [...DEFAULT_TEAM] })

/** 옛 저장·백업은 team이 없었다. 신규 시작과 구별해 기존 동료를 보존한다. */
const restoreProgress = (p: Progress): Progress => ({ ...empty(), ...p, team: teamOf(p) })

export function today(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** 기록에 남은 가장 이른 날. 아무것도 없거나 읽을 수 없으면 오늘 */
function earliestDay(p: Progress) {
  try {
    const days = [
      ...(p.attendance ?? []),
      ...[...p.completions, ...(p.practices ?? []), ...(p.talks ?? [])].map((x) => x.date),
      ...[...(p.gifts ?? []), ...(p.purchases ?? [])].map((x) => today(new Date(x.ts))),
      ...Object.values(p.mates ?? {}).map((m) => today(new Date(m?.at ?? NaN))),
    ]
    return days.filter((d) => dayOk(d, Date.now())).sort()[0] ?? today()
  } catch {
    return today() // 목록 하나가 상해도 기록을 읽는 일은 막지 않는다
  }
}
/** firstDay가 없는 기록은 이 값이 생기기 전에 만든 것이므로 예전부터 쓰던 사람으로 표시한다(빈 값은 이상한 날짜를 지운 자리라 날만 채운다) */
const markStart = (p: Progress): Progress => (p.firstDay ? p : { ...p, ...(p.firstDay == null && { early: true as const }), firstDay: earliestDay(p) })
/** 초기화하거나 백업을 불러와도 남길 표시: 하나라도 예전 사용자면 예전 사용자, 처음 쓴 날은 가장 이른 날 */
export function startOf(...list: Progress[]): Pick<Progress, 'early' | 'firstDay'> {
  const firstDay = list.flatMap((p) => p.firstDay || []).sort()[0]
  return { ...(list.some((p) => p.early) && { early: true as const }), ...(firstDay && { firstDay }) }
}

function safeGet(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function safeSet(key: string, v: string) {
  try {
    localStorage.setItem(key, v)
    return true
  } catch {
    return false
  }
}

export function loadProgress(): Progress {
  const raw = safeGet(PROGRESS_KEY)
  if (!raw) return { ...empty(), firstDay: today() }
  try {
    const p = JSON.parse(raw) as Progress
    if (p && p.version === 1 && Array.isArray(p.completions)) return markStart(restoreProgress(p))
  } catch {
    /* 손상된 데이터는 무시 */
  }
  return markStart(empty())
}

export function saveProgress(p: Progress) {
  return safeSet(PROGRESS_KEY, JSON.stringify(p))
}

export function loadSession(): Session | null {
  const raw = safeGet(SESSION_KEY)
  if (!raw) return null
  try {
    const s = JSON.parse(raw) as Session
    return PROJECTS.some((p) => p.id === s.projectId) ? s : null
  } catch {
    return null
  }
}
export function saveSession(s: Session | null) {
  if (s) safeSet(SESSION_KEY, JSON.stringify(s))
  else {
    try {
      localStorage.removeItem(SESSION_KEY)
    } catch {
      /* noop */
    }
  }
}

/** "저장 안 하고 나가기": 이 프로젝트의 진행 내용(단계·배치·해설 본 표시·시뮬레이션 횟수)만 지운다. 완료 기록은 그대로다 */
export function dropSession(projectId: string) {
  if (loadSession()?.projectId === projectId) saveSession(null)
}

/** 프로젝트 완료 기록. 같은 날 같은 프로젝트는 완료 수에 1회만 반영 */
export function recordCompletion(p: Progress, projectId: string, stars: number, peeked: boolean) {
  const d = today()
  const counted = !p.completions.some((c) => c.projectId === projectId && c.date === d && c.counted)
  const review = p.completions.some((c) => c.projectId === projectId && c.date < d)
  const c: Completion = { projectId, date: d, ts: Date.now(), stars, peeked, counted, review }
  return { next: { ...p, completions: [...p.completions, c] }, completion: c }
}

/** 이미 한 번이라도 끝까지 완료한 프로젝트인지 */
export function isCleared(p: Progress, projectId: string) {
  return p.completions.some((c) => c.projectId === projectId)
}

/** 지금 다시 하기를 끝내면 골드를 받는지(같은 날 같은 프로젝트·같은 종류는 한 번만) */
export const practicePays = (p: Progress, projectId: string, kind: PracticeKind, d = today()) =>
  !(p.practices ?? []).some((x) => x.projectId === projectId && x.kind === kind && x.date === d && x.counted)

/** 퀴즈·구성도만 다시 하기 기록 */
export function recordPractice(p: Progress, projectId: string, kind: PracticeKind, peeked: boolean) {
  const d = today()
  const counted = practicePays(p, projectId, kind, d)
  const pr: Practice = { projectId, kind, date: d, ts: Date.now(), peeked, counted }
  return { next: { ...p, practices: [...(p.practices ?? []), pr] }, practice: pr }
}

export function todayCount(p: Progress) {
  const d = today()
  return p.completions.filter((c) => c.date === d && c.counted).length
}

export function studyDays(p: Progress) {
  return new Set(p.completions.map((c) => c.date))
}

export function streak(p: Progress) {
  const days = studyDays(p)
  const d = new Date()
  // 오늘 아직 안 했으면 어제부터 센다
  if (!days.has(today(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (days.has(today(d))) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

export function bestStars(p: Progress, projectId: string) {
  return p.completions.filter((c) => c.projectId === projectId).reduce((m, c) => Math.max(m, c.stars), 0)
}

export function doneProjects(p: Progress, level?: number) {
  const ids = new Set(p.completions.map((c) => c.projectId))
  return PROJECTS.filter((pr) => ids.has(pr.id) && (!level || pr.level === level))
}

/** 해금된 최고 등급 */
export function unlockedLevel(p: Progress): 1 | 2 | 3 {
  let lv: 1 | 2 | 3 = 1
  for (const L of LEVELS) {
    if (L.level === 1) continue
    if (doneProjects(p, L.level - 1).length >= L.need) lv = L.level
    else break
  }
  return lv
}

/** 프로젝트마다 가장 높은 별을 더한 수 */
export const totalStars = (p: Progress) => doneProjects(p).reduce((s, x) => s + bestStars(p, x.id), 0)

export function exportJson(p: Progress) {
  return JSON.stringify({ app: 'cloud-quest', exportedAt: new Date().toISOString(), progress: p }, null, 2)
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
/** 백업에 들어 있을 수 있는 목록과 각 항목이 꼭 가져야 하는 값. 없는 목록은 괜찮다(옛 백업) */
const BACKUP_LISTS: Record<string, (x: unknown) => boolean> = {
  completions: (x) => isObj(x) && typeof x.projectId === 'string' && typeof x.date === 'string' && typeof x.ts === 'number' && typeof x.stars === 'number',
  practices: (x) => isObj(x) && typeof x.projectId === 'string' && typeof x.date === 'string' && typeof x.ts === 'number',
  gifts: (x) => isObj(x) && typeof x.to === 'string' && typeof x.cost === 'number' && typeof x.points === 'number',
  talks: (x) => isObj(x) && typeof x.to === 'string' && typeof x.date === 'string',
  purchases: (x) => isObj(x) && typeof x.item === 'string' && typeof x.cost === 'number',
  attendance: (x) => typeof x === 'string',
  seenEpisodes: (x) => typeof x === 'string',
  team: (x) => typeof x === 'string',
}

/** 백업 글을 읽는다. 읽을 수 없으면 이유를 돌려주고 지금 기록은 건드리지 않는다. odd는 앱이 만들 수 없는 값이라 빼거나 고친 기록 수(backupCheck.ts) */
export function readBackup(text: string): { p: Progress; odd: number } | { why: string } {
  if (!text.trim()) return { why: '내용이 비어 있어요. 백업한 내용을 넣어 주세요.' }
  let o: unknown
  try {
    o = JSON.parse(text)
  } catch {
    return { why: '백업 내용이 아니거나 중간에 잘렸어요. 처음부터 끝까지 모두 복사했는지 확인해 주세요.' }
  }
  const p = isObj(o) ? (o.progress ?? o) : null
  if (!isObj(p) || p.version !== 1 || !Array.isArray(p.completions)) return { why: '이 앱의 백업이 아니에요.' }
  const listsOk = Object.entries(BACKUP_LISTS).every(([k, ok]) => p[k] == null || (Array.isArray(p[k]) && (p[k] as unknown[]).every(ok)))
  const restOk = (p.dailyGoal === undefined || typeof p.dailyGoal === 'number') && ['placed', 'layout', 'mates'].every((k) => p[k] == null || isObj(p[k]))
  if (!listsOk || !restOk) return { why: '백업 내용이 손상돼 불러올 수 없어요. 다른 백업으로 해 보세요.' }
  const r = cleanBackup(restoreProgress(p as unknown as Progress))
  return { ...r, p: markStart(r.p) }
}

export function importJson(text: string): Progress | null {
  const r = readBackup(text)
  return 'p' in r ? r.p : null
}

/** 완료 기록의 "완료 수 반영(counted)"·"복습(review)" 표시를 시간순으로 다시 계산한다 */
export function normalizeCompletions(list: Completion[]): Completion[] {
  const rest = [...list].sort((a, b) => a.ts - b.ts)
  const seenDay = new Set<string>()
  return rest.map((c) => {
    const key = `${c.projectId}|${c.date}`
    const counted = !seenDay.has(key)
    seenDay.add(key)
    const review = rest.some((x) => x.projectId === c.projectId && x.date < c.date)
    return { ...c, counted, review }
  })
}

/** 다시 하기 기록의 보상 반영(counted)을 다시 계산한다(같은 날 같은 프로젝트·같은 종류는 1회) */
export function normalizePractices(list: Practice[]): Practice[] {
  const seen = new Set<string>()
  return [...list]
    .sort((a, b) => a.ts - b.ts)
    .map((x) => {
      const key = `${x.projectId}|${x.kind}|${x.date}`
      const counted = !seen.has(key)
      seen.add(key)
      return { ...x, counted }
    })
}

/** 완료 기록 하나를 지우고, 남은 기록의 "완료 수 반영(counted)"·"복습(review)" 표시를 다시 계산한다 */
export function deleteCompletion(p: Progress, ts: number): Progress {
  return { ...p, completions: normalizeCompletions(p.completions.filter((c) => c.ts !== ts)) }
}

export const emptyProgress = empty

// ── 골드·출석·선물 ──
// 골드는 따로 저장하지 않고 기록(완료·출석·선물)에서 계산한다. 완료 기록을 지우면 그 보상도 함께 빠진다.
// 칭호 골드도 지금 가진 칭호로 계산한다. 그래서 두 번 주지 않고, 칭호가 사라지면(프로젝트가 늘어 '클라우드 정복자'가 풀리는 때 등) 그만큼 줄어든다.

/** 완료 기록 하나로 받은 골드. 같은 날 반복은 0, 다른 날 복습은 기본 골드 절반 */
export function completionGold(c: Completion) {
  if (!c.counted) return 0
  const p = PROJECTS.find((x) => x.id === c.projectId)
  if (!p) return 0
  const base = LEVEL_GOLD[p.level]
  return Math.round(base * (c.review ? REVIEW_RATE : 1)) + STAR_BONUS * Math.max(0, c.stars - 1)
}

/** 다시 하기 보상: 기본 골드 × 종류별 비율(해설 보면 절반). 같은 날 반복은 0 */
export function practiceGold(x: Practice) {
  if (!x.counted) return 0
  const p = PROJECTS.find((y) => y.id === x.projectId)
  if (!p) return 0
  return Math.round(LEVEL_GOLD[p.level] * PRACTICE_RATE[x.kind] * (x.peeked ? PRACTICE_PEEK_RATE : 1))
}

/** 미리보기(아티팩트) 빌드에서만: 선물 흐름을 확인할 수 있게 골드를 넉넉히 준다 */
const PREVIEW_GOLD = import.meta.env?.VITE_PREVIEW_LINES === '1' ? 50000 : 0

export function goldEarned(p: Progress) {
  return (
    PREVIEW_GOLD +
    p.completions.reduce((s, c) => s + completionGold(c), 0) +
    (p.practices ?? []).reduce((s, x) => s + practiceGold(x), 0) +
    (p.attendance?.length ?? 0) * ATTEND_GOLD +
    titleGold(ownedTitles(p))
  )
}

/** 이 칭호들로 받는 골드 */
export const titleGold = (ids: Iterable<string>) => {
  const has = new Set(ids)
  return TITLES.reduce((s, t) => s + (has.has(t.id) ? t.gold : 0), 0)
}

export function goldSpent(p: Progress) {
  return (p.gifts ?? []).reduce((s, g) => s + g.cost, 0) + (p.purchases ?? []).reduce((s, x) => s + x.cost, 0)
}

export function goldBalance(p: Progress) {
  return Math.max(0, goldEarned(p) - goldSpent(p))
}

/** 오늘 처음 접속했으면 출석 기록을 더한 새 Progress, 이미 출석했으면 null */
export function checkIn(p: Progress): Progress | null {
  const d = today()
  if (p.attendance?.includes(d)) return null
  return { ...p, attendance: [...(p.attendance ?? []), d] }
}

// ── 사무실: 팀워크 ──
// 자리(팀장·선배·동기)마다 쌓인다. 예전에 같은 자리의 여러 동료에게 쌓은 간식·대화 기록도 그 자리로 합친다.
// 팀워크 = 간식 나누기 점수 + 이야기하기(동료별 하루 1번) + 함께한 프로젝트 완료(완료 수에 반영된 1회마다)
// 예전 호감도(간식 점수)는 그대로 이어지고, 단계 구간은 rewards.ts의 BONDS(0·50·150·300)를 따른다.

const projectCast = new Map<string, Set<string>>()
/** 프로젝트 대화·퀴즈에 등장하는 동료 */
export function projectFriends(projectId: string) {
  let s = projectCast.get(projectId)
  if (!s) {
    s = new Set()
    const pr = PROJECTS.find((x) => x.id === projectId)
    for (const st of pr?.steps ?? []) {
      const lines = (st as { lines?: { who: string }[] }).lines ?? []
      for (const l of lines) s.add(l.who)
      const q = (st as { quiz?: unknown }).quiz
      for (const item of Array.isArray(q) ? q : q ? [q] : []) {
        const who = (item as { who?: string; speaker?: string }).who ?? (item as { speaker?: string }).speaker
        if (who) s.add(who)
      }
      const scene = st as { who?: string }
      if (scene.who) s.add(scene.who)
    }
    projectCast.set(projectId, s)
  }
  return s
}

export function teamworkParts(p: Progress, seat: SeatId) {
  const snack = (p.gifts ?? []).filter((g) => seatOf(g.to) === seat).reduce((s, g) => s + g.points, 0)
  const talkDays = new Set((p.talks ?? []).filter((t) => seatOf(t.to) === seat).map((t) => t.date)).size
  const projects = p.completions.filter((c) => c.counted && projectFriends(c.projectId).has(seat)).length
  return { snack, talk: talkDays * TALK_POINTS, project: projects * PROJECT_POINTS }
}

export function teamwork(p: Progress, seat: SeatId) {
  const x = teamworkParts(p, seat)
  return x.snack + x.talk + x.project
}

export function talkedToday(p: Progress, seat: SeatId) {
  const d = today()
  return (p.talks ?? []).some((t) => seatOf(t.to) === seat && t.date === d)
}
export function talkCount(p: Progress, seat: SeatId) {
  return (p.talks ?? []).filter((t) => seatOf(t.to) === seat).length
}
/** 이야기하기 기록. 오늘 첫 대화면 팀워크가 오른다 */
export function logTalk(p: Progress, to: SeatId) {
  const gained = talkedToday(p, to) ? 0 : TALK_POINTS
  return { next: { ...p, talks: [...(p.talks ?? []), { ts: Date.now(), to, date: today() }] }, gained }
}

// ── 사무실: 가구·기념품 ──
export function ownsItem(p: Progress, id: string) {
  const f = FURNITURE.find((x) => x.id === id)
  if (f) return f.price === 0 || (p.purchases ?? []).some((x) => x.item === id)
  return earnedMementos(p).has(id)
}

export function buyItem(p: Progress, id: string, cost: number): Progress {
  return { ...p, purchases: [...(p.purchases ?? []), { ts: Date.now(), item: id, cost }] }
}

export function placedMap(p: Progress): Record<string, string | null> {
  return { ...DEFAULT_PLACED, ...(p.placed ?? {}) }
}

/** 자리에 배치. 기념품을 다른 전시 자리에서 옮겨 오면 원래 자리는 비운다 */
export function placeItem(p: Progress, slot: string, item: string | null): Progress {
  const cur = placedMap(p)
  const next: Record<string, string | null> = { ...cur, [slot]: item }
  if (item)
    for (const s of SLOTS) if (s.id !== slot && s.kind === 'display' && next[s.id] === item) next[s.id] = null
  return { ...p, placed: next }
}

/** 지금 사무실 배치. 보유하지 않은 물건과 올려 둔 가구가 사라진 작은 물건은 뺀다 */
export function layoutOf(p: Progress): Layout {
  const raw = p.layout ?? layoutFromLegacy(placedMap(p))
  const out: Layout = {}
  const team = teamOf(p)
  for (const [key, pl] of Object.entries(raw)) {
    let id = key
    if (isMate(key)) {
      const who = key.slice(MATE_PREFIX.length)
      // 판 3 전에는 동료별로 위치를 저장했다 → 그때 팀에 있던 사람의 위치만 그 자리로 옮긴다
      if ((p.layoutVer ?? 1) < 3 ? !team.includes(who) : seatOf(who) !== who) continue
      id = MATE_PREFIX + seatOf(who)
    } else if (!ownsItem(p, id)) continue
    out[id] = pl.host === 'desk' ? { ...pl, host: DESK_ID } : pl
  }
  // 책상이 고정 가구였던 때(판 1) 저장한 배치에는 책상이 없다 → 예전 자리에 둔다. 판 2부터 없으면 사용자가 보관한 것
  if ((p.layoutVer ?? 1) < 2 && !out[DESK_ID]) out[DESK_ID] = { x: DESK.x, y: DESK.y }
  for (const [id, pl] of Object.entries(out)) if (pl.host && !out[pl.host]) delete out[id]
  return out
}

/** 물건 하나 놓기·옮기기(null이면 보관함으로). 선반을 치우면 그 위 물건도 보관함으로 간다 */
export function setPlacement(p: Progress, id: string, place: Place | null): Progress {
  const next: Layout = { ...layoutOf(p) }
  if (place) next[id] = place
  else {
    delete next[id]
    if (isHost(id)) for (const [k, v] of Object.entries(next)) if (v.host === id) delete next[k]
  }
  return { ...p, layout: next, layoutVer: 3 }
}

function longestStreak(p: Progress) {
  const days = [...studyDays(p)].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of days) {
    if (prev) {
      const t = new Date(prev + 'T00:00:00')
      t.setDate(t.getDate() + 1)
      run = today(t) === d ? run + 1 : 1
    } else run = 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** 성과·공동 목표로 받은 기념품 id */
export function earnedMementos(p: Progress) {
  const done = doneProjects(p).length
  const lv = unlockedLevel(p)
  const lowest = Math.min(...SEAT_IDS.map((s) => teamwork(p, s)))
  const ok: Record<string, boolean> = {
    m_first: p.completions.length > 0,
    m_star: p.completions.some((c) => c.stars >= 3),
    m_ten: done >= 10,
    m_streak: longestStreak(p) >= 7,
    m_junior: lv >= 2,
    m_senior: lv >= 3,
    m_all: done >= PROJECTS.length,
    t_drip: lowest >= BONDS[1].min,
    t_plant: giftKinds(p).size >= GIFT_KINDS_NEED,
    team_photo: lowest >= BONDS[2].min,
    t_flag: lowest >= BONDS[3].min,
  }
  return new Set(MEMENTOS.filter((m) => ok[m.id]).map((m) => m.id))
}

/** 지금까지 나눈 간식·선물 종류(선물 도감) */
export const giftKinds = (p: Progress) => new Set((p.gifts ?? []).map((g) => g.item))

export function giveGift(p: Progress, to: SeatId, item: string, cost: number, points: number): Progress {
  return { ...p, gifts: [...(p.gifts ?? []), { ts: Date.now(), to, item, cost, points }] }
}

// ── 칭호 ──
/** before에는 없고 after에 새로 생긴 칭호 id */
export const newTitles = (before: Progress, after: Progress) => {
  const had = ownedTitles(before)
  return [...ownedTitles(after)].filter((id) => !had.has(id))
}

/** 칭호 조건마다 지금까지 쌓은 수. 지금 없는 프로젝트의 기록은 세지 않는다 */
function titleCounts(p: Progress): Record<TitleCount, number> {
  const done = doneProjects(p)
  const known = new Set(done.map((x) => x.id))
  const completions = p.completions.filter((c) => known.has(c.projectId)).sort((a, b) => a.ts - b.ts)
  const perfect = new Set<string>()
  const low = new Set<string>()
  const byDay = new Map<string, Set<string>>()
  let comeback = 0
  for (const c of completions) {
    byDay.set(c.date, (byDay.get(c.date) ?? new Set()).add(c.projectId))
    if (c.stars < 3) low.add(c.projectId)
    else {
      if (low.has(c.projectId)) comeback = 1
      if (!c.peeked) perfect.add(c.projectId)
    }
  }
  const practices = (p.practices ?? []).filter((x) => x.counted && PROJECTS.some((y) => y.id === x.projectId))
  return {
    done: done.length,
    perfect: perfect.size,
    hard: done.filter((x) => x.level === 3).length,
    streak: longestStreak(p),
    review: completions.filter((c) => c.counted && c.review).length + practices.length,
    talked: SEAT_IDS.filter((s) => talkCount(p, s) > 0).length,
    teamwork: Math.min(...SEAT_IDS.map((s) => teamwork(p, s))), // 세 동료 중 가장 낮은 점수
    oneDay: Math.max(0, ...[...byDay.values()].map((x) => x.size)),
    comeback,
    furniture: new Set((p.purchases ?? []).map((x) => x.item).filter(Boolean)).size,
    attendance: longestAttendance(p),
  }
}

export interface TitleStatus {
  t: Title
  /** 지금까지 쌓은 수(need를 넘지 않게 자름) */
  cur: number
  need: number
  got: boolean
}

/** 모든 칭호의 진행과 받음 여부. 기록에서만 계산한다 */
export function titleStatus(p: Progress): TitleStatus[] {
  const counts = titleCounts(p)
  return TITLES.map((t) => {
    const need = t.need === 'all' ? PROJECTS.filter((x) => t.count !== 'hard' || x.level === 3).length : t.need
    const n = counts[t.count]
    return { t, cur: Math.min(n, need), need, got: n >= need }
  })
}

/** 보유한 칭호 id */
export const ownedTitles = (p: Progress) => new Set(titleStatus(p).flatMap((s) => (s.got ? [s.t.id] : [])))

/** 아직 못 받은 칭호 중 계열마다 바로 다음 것(특별은 모두). 진행 비율이 높은 것부터 */
export function nextTitles(all: TitleStatus[]) {
  const first = new Set<string>()
  return all
    .filter(({ t, got }) => {
      if (got || (t.tier && first.has(t.series))) return false
      first.add(t.series)
      return true
    })
    .sort((a, b) => b.cur / b.need - a.cur / a.need)
}

// ── 동료 3명: 팀장·선배·동기 한 명씩. 꾸민 모습·성격이 프로젝트 대화에도 나온다 ──
const TEAM_SIZE = 3
/** 같은 자리(팀장·선배·동기) 사람은 한 명만, 서로 다른 동료 3명이어야 유효 */
function validTeam(ids: string[]) {
  if (ids.length !== TEAM_SIZE || new Set(ids).size !== TEAM_SIZE) return false
  if (!ids.every((id) => FRIENDS.some((f) => f.id === id))) return false
  const seats = ids.map(seatOf).filter((x) => x)
  return new Set(seats).size === seats.length
}
/** 예전 팀 선택(옛 기록 이어받기용) */
export const teamOf = (p: Progress): string[] => (p.team && validTeam(p.team) ? [...p.team] : [...LEGACY_TEAM])
/** 지금 세 동료의 이름·성격·외모 */
export const matesOf = (p: Progress): Mates => buildMates(p.mates)
/** 동료 꾸미기 저장(바꾼 자리만) */
export function setMates(p: Progress, changed: Partial<Record<SeatId, Mate>>): Progress {
  const at = Date.now()
  const next = { ...p.mates }
  for (const s of SEAT_IDS) {
    const m = changed[s]
    if (m) next[s] = { ...m, at }
  }
  return { ...p, mates: next }
}

/** 출석이 가장 길게 이어진 일수 */
export function longestAttendance(p: Progress) {
  const days = [...new Set(p.attendance ?? [])].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of days) {
    if (prev) {
      const t = new Date(prev + 'T00:00:00')
      t.setDate(t.getDate() + 1)
      run = today(t) === d ? run + 1 : 1
    } else run = 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}
