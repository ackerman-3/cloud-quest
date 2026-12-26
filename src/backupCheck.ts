// 불러온 백업에서 앱이 만들 수 없는 값을 빼거나 고친다(store.ts readBackup에서만 쓴다. 앱을 켤 때 읽는 기기 기록에는 쓰지 않는다).
// 날짜가 이상한 기록은 빼고, 가격과 점수는 앱에 정해진 값으로 고친다. 산 기록을 빼면 쓴 골드가 돌아오므로 아는 물건은 빼지 않는다.
import { FURNITURE } from './data/office'
import { GIFTS, LIKE_BONUS } from './data/rewards'
import type { Completion, GiftLog, Practice, Progress, PurchaseLog, TalkLog } from './store'

const HOUR = 3600000
/** 첫 공개(2026-11-18)보다 조금 앞. 이보다 이른 기록은 있을 수 없다 */
const FIRST_DAY = '2026-11-01'
/** 시간대가 다르거나 시계가 조금 빠른 기기의 기록은 받아 준다 */
const AHEAD = 48 * HOUR
/** 예전 가격과 점수 규칙으로 준 선물로 볼 수 있는 때. 옛 가격은 11월 27일, 옛 점수는 12월 1일에 실제 앱에서 바뀌었고 일주일을 더 봐준다 */
const OLD_RULES_UNTIL = Date.UTC(2026, 11, 8)
/** 값이 바뀐 선물의 예전 가격과 점수. 가격을 바꾸면 여기에 예전 값을 남긴다 */
const OLD_GIFTS = new Map([
  ['plant', { price: 200, points: 20 }],
  ['book', { price: 300, points: 30 }],
  ['pen', { price: 700, points: 70 }],
  ['ticket', { price: 900, points: 90 }],
])
/** 산 적이 있을 수 있는 물건의 가격. 가구 가격은 바뀐 적이 없다. 상점에서 뺀 물건은 여기에 남긴다 */
const PRICES = new Map([...FURNITURE.filter((f) => f.price > 0).map((f) => [f.id, f.price] as const), ['rubber_duck', 80]])
const GIFT_OF = new Map(GIFTS.map((g) => [g.id, g]))

/** YYYY-MM-DD를 UTC 0시로. 없는 날짜(2월 30일 등)면 null */
function dayStart(date: string) {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN
  return !Number.isNaN(t) && new Date(t).toISOString().startsWith(date) ? t : null
}
export const dayOk = (date: string, now: number) => {
  const t = dayStart(date)
  return t !== null && date >= FIRST_DAY && t <= now + AHEAD
}
/** 날짜는 기기 현지 날짜라 시간대(UTC-12~+14)에 따라 ts와 벌어질 수 있다. 한 시간을 더 봐준다 */
const timeOk = (x: { date: string; ts: number }, now: number) => {
  const t = dayStart(x.date)
  return t !== null && dayOk(x.date, now) && Number.isInteger(x.ts) && x.ts >= t - 15 * HOUR && x.ts <= t + 37 * HOUR && x.ts <= now + AHEAD
}

const half = (n: number) => Math.max(1, Math.round(n / 2))
function fixGift(g: GiftLog): GiftLog | null {
  const now = GIFT_OF.get(g.item)
  if (!now) return null
  const old = g.ts >= Date.parse(FIRST_DAY) && g.ts < OLD_RULES_UNTIL
  const before = OLD_GIFTS.get(g.item)
  const cost = g.cost === now.price || (old && g.cost === before?.price) ? g.cost : now.price
  // 점수는 그때의 가격과 짝이 맞아야 한다
  const base = cost === now.price ? now.points : before!.points
  // 기본, 좋아하는 것, 싫어하는 것(예전 규칙), 12월 1일 전의 좋아하는 것(2배. 그때는 지금의 비싼 선물이 없었다)
  const points = [base, base + LIKE_BONUS[now.gift ? 'gift' : 'snack'], half(base), ...(old && (!now.gift || cost !== now.price) ? [base * 2] : [])]
  // 정해진 점수가 아니면 기본 점수로 고치되, 적혀 있던 것보다 올려 주지는 않는다
  const fixed = Number.isInteger(g.points) && g.points > 0 ? Math.min(g.points, base) : base
  return { ...g, cost, points: points.includes(g.points) ? g.points : fixed }
}

/** odd: 빼거나 고친 기록 수 */
export function cleanBackup(p: Progress, now = Date.now()): { p: Progress; odd: number } {
  let odd = 0
  /** 항목마다 고친 것(그대로면 같은 값)을 받고, null이면 뺀다 */
  const each = <T,>(list: T[], fix: (x: T) => T | null) =>
    list.flatMap((x) => {
      const y = fix(x)
      if (y === null || JSON.stringify(y) !== JSON.stringify(x)) odd++
      return y === null ? [] : [y]
    })
  /** 하루에 한 번만 보상하는 기록에서 이미 보상한 것이 또 있으면 보상하지 않은 것으로 고친다 */
  const once = () => {
    const paid = new Set<string>()
    return (key: string, counted: boolean) => {
      if (!counted || paid.has(key)) return false
      paid.add(key)
      return true
    }
  }

  const out = { ...p }
  const paidDone = once()
  const firstDay = new Map<string, string>()
  out.completions = each<Completion>(p.completions, (c) => {
    if (!timeOk(c, now) || ![1, 2, 3].includes(c.stars)) return null
    const first = firstDay.get(c.projectId)
    if (!first || c.date < first) firstDay.set(c.projectId, c.date)
    const counted = paidDone(`${c.projectId}|${c.date}`, c.counted)
    // 앞에 더 이른 날의 기록이 있으면 복습이다(처음 완료로 적어 골드를 더 받지 못하게)
    const review = first && first < c.date ? true : c.review
    return { ...c, ...(counted !== !!c.counted && { counted }), ...(review !== c.review && { review }) }
  })
  if (p.practices) {
    const paid = once()
    out.practices = each<Practice>(p.practices, (x) => {
      if (!timeOk(x, now) || (x.kind !== 'quiz' && x.kind !== 'design')) return null
      const counted = paid(`${x.projectId}|${x.kind}|${x.date}`, x.counted)
      return counted === !!x.counted ? x : { ...x, counted }
    })
  }
  if (p.attendance) {
    const seen = new Set<string>()
    out.attendance = each(p.attendance, (d) => (dayOk(d, now) && !seen.has(d) && seen.add(d) ? d : null))
  }
  if (p.talks) out.talks = each<TalkLog>(p.talks, (t) => (timeOk(t, now) ? t : null))
  if (p.gifts) out.gifts = each<GiftLog>(p.gifts, fixGift)
  if (p.purchases) {
    out.purchases = each<PurchaseLog>(p.purchases, (x) => {
      const cost = PRICES.get(x.item)
      return cost === undefined ? null : { ...x, cost }
    })
  }
  // 처음 쓴 날이 이상하면 비워 두고 store.ts가 다시 채운다. 지우면 예전 사용자로 잘못 표시된다
  if (p.firstDay != null && !(typeof p.firstDay === 'string' && dayOk(p.firstDay, now))) {
    out.firstDay = ''
    odd++
  }
  if (p.early != null && p.early !== true) {
    delete out.early
    odd++
  }
  return { p: out, odd }
}
