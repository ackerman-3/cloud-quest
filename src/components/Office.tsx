import { useEffect, useMemo, useRef, useState } from 'react'
import roomBg from '../assets/office/room.png'
import { ART, ART_PAL } from '../data/officeArt'
import { DESK_SEATS, FURNITURE, GROUPS, MEMENTOS, furniture, memento, type Furniture } from '../data/office'
import { anchorOf, artBox, artOf, canPlace, depthOf, findFree, isFixed, isMate, kindOf, MATE_PREFIX, placeFromScreen, proj, type Layout, type Place } from '../data/officeLayout'
import { ROOM, SPRITES } from '../data/officeSprites'
import { renameMates, type SeatId } from '../data/cast'
import { charsOf, personaOf, SEAT_IDS, seatLabel } from '../data/mates'
import { BONDS, friend, GOLD, TALK_POINTS, PROJECT_POINTS, bondOf, giftPoints, giftReplies, likesItem, type GiftItem } from '../data/rewards'
import { W as SPR_W, H as SPR_H } from '../pixel'
import {
  buyItem,
  earnedMementos,
  giveGift,
  goldBalance,
  logTalk,
  ownsItem,
  layoutOf,
  setPlacement,
  talkCount,
  talkedToday,
  teamwork,
  teamworkParts,
  type Progress,
  matesOf,
} from '../store'
import type { Line } from '../types'
import { GiftPanel } from './GiftPanel'
import { MateEditor } from './MateEditor'
import { Sprite } from './Sprite'
import { lineMood, useDialogue } from './dialogue'
import { useZoom, ZOOM_MAX } from './useZoom'

const fmt = (n: number) => n.toLocaleString('ko-KR')
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** officeArt.ts의 픽셀 아트를 SVG로 그린다(같은 색이 이어지는 칸은 한 사각형으로) */
export function PixelArt({ name, className, title }: { name: string; className?: string; title?: string }) {
  const rows = ART[name]
  const rects = useMemo(() => {
    const out: { x: number; y: number; w: number; c: string }[] = []
    rows?.forEach((row, y) => {
      let x = 0
      while (x < row.length) {
        const ch = row[x]
        if (ch === '.') {
          x++
          continue
        }
        let w = 1
        while (row[x + w] === ch) w++
        out.push({ x, y, w, c: ART_PAL[ch] })
        x += w
      }
    })
    return out
  }, [rows])
  if (!rows) return null
  return (
    <svg className={className} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" role={title ? 'img' : undefined} aria-label={title}>
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  )
}

// 아이소메트릭 가구 그림(scripts/office-room.py가 만든 PNG)
const FURN_IMG = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/office/*.png', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [
    k.split('/').pop()!.replace('.png', ''),
    v as string,
  ]),
)

/** 가구는 아이소 PNG, 기념품은 픽셀 아트 */
export function ItemArt({ name, className, title }: { name: string; className?: string; title?: string }) {
  if (FURN_IMG[name] && SPRITES[name]) return <img src={FURN_IMG[name]} className={`pix ${className ?? ''}`} alt={title ?? ''} draggable={false} />
  return <PixelArt name={name} className={className} title={title} />
}

/** 그림 px 상자 → 장면 안 백분율 위치 */
const pctBox = (b: { left: number; top: number; w: number; h: number }) => ({
  left: `${(b.left / ROOM.W) * 100}%`,
  top: `${(b.top / ROOM.H) * 100}%`,
  width: `${(b.w / ROOM.W) * 100}%`,
  height: `${(b.h / ROOM.H) * 100}%`,
})
/** 기준점(바닥 가운데)이 바닥 좌표에 오도록 놓은 상자(동료·고정 책상) */
const footBox = (x: number, y: number, m: { w: number; h: number; ax: number; ay: number }) => {
  const { sx, sy } = proj(x, y)
  return pctBox({ left: sx - m.ax, top: sy - m.ay, w: m.w, h: m.h })
}
const itemName = (id: string) => furniture(id)?.name ?? memento(id)?.name ?? id
const itemArt = artOf
const MATE_BOX = { w: SPR_W, h: SPR_H, ax: SPR_W / 2, ay: SPR_H - 1 }
/** 벽 기울기(가로 2칸에 세로 1칸) */
const SKEW = (Math.atan(0.5) * 180) / Math.PI

type Drawable = { key: string; y: number; node: React.ReactNode }
type Bubble = { lines: Line[]; i: number } | null
type Pop = { text: string; key: number } | null

/** 배치된 물건 + 고정 책상을 그리기 순서 값과 함께 만든다 */
function roomItems(
  layout: Layout,
  opt: {
    movable?: boolean
    pick?: string | null
    bad?: boolean
    trial?: string | null
    lifted?: string | null
  } = {},
): Drawable[] {
  const out: Drawable[] = []
  for (const [id, p] of Object.entries(layout)) {
    if (isMate(id)) continue
    const box = artBox(layout, id, p)
    const kind = kindOf(id)
    const on = opt.pick === id
    const cls = [
      'o-item',
      kind === 'rug' ? 'floor' : '',
      kind === 'small' ? 'small' : '',
      opt.movable ? 'movable' : '',
      on ? 'picked' : '',
      on && opt.bad ? 'bad' : '',
      opt.trial === id ? 'trial' : '',
      opt.lifted === id ? 'lifted' : '',
    ].join(' ')
    const tf = p.wall ? `skewY(${p.wall === 'L' ? -SKEW : SKEW}deg)` : p.flip ? 'scaleX(-1)' : undefined
    out.push({
      key: id,
      y: depthOf(layout, id, p),
      node: (
        <div
          key={id}
          className={cls}
          style={pctBox(box)}
          data-id={opt.movable ? id : undefined}
          aria-label={opt.movable ? `${itemName(id)} 옮기기` : undefined}
        >
          <div className="o-art-wrap" style={tf ? { transform: tf } : undefined}>
            <ItemArt name={box.art} className="o-art" title={itemName(id)} />
          </div>
          {opt.trial === id && <i className="o-trial-tag">미리보기</i>}
        </div>
      ),
    })
  }
  return out
}

/** 홈 화면용 작은 사무실 장면(보기 전용). 배치한 가구·기념품과 동료가 그대로 보인다 */
export function OfficeMini({ progress, onOpen }: { progress: Progress; onOpen: () => void }) {
  const lay = layoutOf(progress)
  const chars = charsOf(matesOf(progress))
  const layers = roomItems(lay)
  for (const [i, id] of SEAT_IDS.entries()) {
    const m = { id, ...DESK_SEATS[i], ...(lay[MATE_PREFIX + id] ?? {}) }
    layers.push({
      key: m.id,
      y: m.x + m.y,
      node: (
        <div key={m.id} className="o-mate mini" style={footBox(m.x, m.y, MATE_BOX)}>
          <Sprite cfg={chars[m.id]} flip={m.flip} className="o-sprite" />
        </div>
      ),
    })
  }
  layers.sort((a, b) => a.y - b.y)
  return (
    <button className="office-mini" onClick={onOpen} aria-label="내 사무실로 가기" style={{ aspectRatio: `${ROOM.W} / ${ROOM.H}` }}>
      <div className="o-world" style={{ backgroundImage: `url(${roomBg})` }}>
        {layers.map((l) => l.node)}
      </div>
    </button>
  )
}

export function Office({
  progress,
  setProgress,
  entry,
}: {
  progress: Progress
  setProgress: (p: Progress) => void
  entry?: SeatId | 'editor'
}) {
  const [sel, setSel] = useState<SeatId | null>(entry && entry !== 'editor' ? entry : null)
  const [mode, setMode] = useState<'main' | 'gift'>('main')
  const [bubble, setBubble] = useState<Bubble>(null)
  const [pop, setPop] = useState<Pop>(null)
  /** 선물을 받은 순간의 연출 */
  const [fx, setFx] = useState<{ emoji: string; like: boolean; key: number } | null>(null)
  const [decor, setDecor] = useState(false)
  /** 꾸미기에서 고른 물건 */
  const [pick, setPick] = useState<string | null>(null)
  /** 사기 전에 미리 놓아 본 물건(저장하지 않음) */
  const [trial, setTrial] = useState<{ id: string; place: Place } | null>(null)
  /** 끄는 중인 물건의 임시 위치 */
  const [dragging, setDragging] = useState<{ id: string; place: Place } | null>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const [inv, setInv] = useState<'floor' | 'wall' | 'small'>('floor')
  const [shop, setShop] = useState<null | 'furniture' | 'memento'>(null)
  const [ask, setAsk] = useState<Furniture | null>(null)
  const [bought, setBought] = useState<Furniture | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  // 아래 패널(꾸미기·상점)을 끌어내려 접으면 사무실 장면이 남은 화면을 가득 채운다
  const [full, setFull] = useState(false)
  const [fullH, setFullH] = useState(0)
  const zoom = useZoom(ROOM.W / ROOM.H, full)
  const drag = useRef<number | null>(null)
  useEffect(() => {
    if (!full) return
    const measure = () => {
      const el = zoom.box.current
      const nav = document.querySelector('.bottom-nav') as HTMLElement | null
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY
      setFullH(Math.max(240, window.innerHeight - top - (nav?.offsetHeight ?? 64) - 52))
    }
    window.scrollTo(0, 0)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full])
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => (drag.current = e.touches[0].clientY),
    onTouchEnd: (e: React.TouchEvent) => {
      if (drag.current == null) return
      const dy = e.changedTouches[0].clientY - drag.current
      drag.current = null
      if (!full && dy > 40) setFull(true)
      if (full && dy < -30) setFull(false)
    },
  }
  const zs = zoom.view.s
  const toTop = () => sheetRef.current?.scrollTo({ top: 0, behavior: 'smooth' })

  const balance = goldBalance(progress)
  const earned = earnedMementos(progress)
  const mates = useMemo(() => matesOf(progress), [progress])
  const chars = useMemo(() => charsOf(mates), [mates])
  const nameOf = (id: string) => (isMate(id) ? (chars[id.slice(MATE_PREFIX.length)]?.name ?? '') : itemName(id))

  const [editSeat, setEditSeat] = useState<SeatId | null>(entry === 'editor' ? 'lead' : null)
  const say = (m: string) => setToast(m)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  // ── 동료 패널 ──
  // f는 이 자리 동료가 고른 성격의 대화·취향, 이름과 모습은 chars[sel]
  const f = sel ? friend(mates[sel].persona) : null
  const pts = sel ? teamwork(progress, sel) : 0
  const bond = bondOf(pts)
  const greetLine: Line | null = f && sel ? { who: sel, text: f.greet[bond.idx] } : null
  const line = bubble ? bubble.lines[bubble.i] : greetLine
  const text = renameMates(line?.text ?? '', mates)
  const { typing, visible, reveal } = useDialogue(text, bubble?.i ?? -1)
  const speaking = typing && line?.who !== 'me'
  const mood = fx ? (fx.like && typing ? 'surprised' : 'happy') : !bubble ? 'happy' : lineMood(text)
  const hasNext = bubble && bubble.i + 1 < bubble.lines.length

  const openFriend = (id: SeatId) => {
    if (decor) return
    setSel(id)
    setMode('main')
    setBubble(null)
    setPop(null)
    setFx(null)
  }
  const closePanel = () => {
    setSel(null)
    setBubble(null)
    setPop(null)
    setFx(null)
  }

  /** 새로 받은 기념품·올라간 팀워크 단계 알림 */
  const afterGain = (next: Progress) => {
    if (!sel) return
    const was = earnedMementos(progress)
    const got = [...earnedMementos(next)].filter((m) => !was.has(m))
    const stage = bondOf(teamwork(next, sel))
    if (got.length) say(`🎁 기념품을 받았어요: ${got.map((m) => memento(m)?.name).join(', ')}`)
    else if (stage.idx > bond.idx) say(`🎉 ${chars[sel].name}: "${stage.name}" 단계가 됐어요!`)
  }

  const talk = () => {
    if (!f || !sel) return
    const t = f.talks[talkCount(progress, sel) % f.talks.length]
    const { next, gained } = logTalk(progress, sel)
    setProgress(next)
    setBubble({ lines: t.map((l) => (l.who === 'me' ? l : { ...l, who: sel })), i: 0 })
    setMode('main')
    setFx(null)
    setPop(gained ? { text: `팀워크 +${gained}`, key: Date.now() } : null)
    if (!gained) say('오늘 이야기하기 팀워크는 이미 받았어요. 대화는 계속 들을 수 있어요.')
    afterGain(next)
    toTop()
  }

  const give = (item: GiftItem, wished: boolean) => {
    if (!f || !sel || balance < item.price) return
    const add = giftPoints(f, item, wished)
    const like = wished || likesItem(f, item)
    const next = giveGift(progress, sel, item.id, item.price, add)
    setProgress(next)
    setBubble({ lines: [{ who: sel, text: pickOne(giftReplies(f, item)) }], i: 0 })
    setPop({ text: `팀워크 +${add}${wished ? ' · 딱 먹고 싶던 것!' : like ? ' · 좋아하는 선물!' : ''}`, key: Date.now() })
    setFx({ emoji: item.emoji, like, key: Date.now() })
    afterGain(next)
    toTop()
  }

  const tapBubble = () => {
    if (typing) return reveal()
    if (bubble && bubble.i + 1 < bubble.lines.length) setBubble({ ...bubble, i: bubble.i + 1 })
  }

  // ── 꾸미기(자유 배치) ──
  const layout = layoutOf(progress)
  /** 지금 팀 동료 위치(옮긴 적 없으면 기본 자리) */
  const matePlaces: Layout = Object.fromEntries(
    SEAT_IDS.map((id, i) => [MATE_PREFIX + id, layout[MATE_PREFIX + id] ?? { x: DESK_SEATS[i].x, y: DESK_SEATS[i].y, flip: DESK_SEATS[i].flip }]),
  )
  const things: Layout = Object.fromEntries(Object.entries(layout).filter(([k]) => !isMate(k)))
  /** 동료 + 미리 놓아 본 물건까지 더한 배치 */
  const base: Layout = { ...things, ...matePlaces, ...(trial ? { [trial.id]: trial.place } : {}) }
  /** 화면에 보일 배치(끄는 중인 위치 반영) */
  const shownLayout: Layout = dragging ? { ...base, [dragging.id]: dragging.place } : base
  const dragBad = !!dragging && !canPlace(base, dragging.id, dragging.place)

  const startDecor = () => {
    closePanel()
    setShop(null)
    setDecor(true)
    setPick(null)
  }
  const endDecor = () => {
    setDecor(false)
    setPick(null)
    setTrial(null)
    setDragging(null)
  }
  /** 위치 바꾸기(미리보기 물건이면 임시 위치만 바꿈). 놓을 수 없으면 false */
  const commit = (id: string, place: Place | null) => {
    if (place && !canPlace(base, id, place)) return false
    if (trial && trial.id === id) {
      if (place) setTrial({ id, place })
      else setTrial(null)
      return true
    }
    setProgress(setPlacement(progress, id, place))
    return true
  }
  /** 보관함 물건을 빈자리에 꺼내 놓기 */
  const takeOut = (id: string) => {
    const place = findFree(base, id)
    if (!place) {
      say(kindOf(id) === 'small' ? '책상·선반 위에 빈자리가 없어요. 선반을 더 놓거나 다른 소품을 보관해 보세요.' : kindOf(id) === 'wall' ? '벽에 빈자리가 없어요.' : '바닥에 빈자리가 없어요. 다른 물건을 옮기거나 보관해 보세요.')
      return
    }
    setTrial(null)
    setProgress(setPlacement(progress, id, place))
    setPick(id)
  }
  /** 상점에서: 사기 전에 사무실에 놓아 보기 */
  const tryOn = (x: Furniture) => {
    const place = findFree(layout, x.id)
    setShop(null)
    setAsk(null)
    closePanel()
    setDecor(true)
    if (!place) {
      setPick(null)
      say('놓아 볼 빈자리가 없어요. 다른 물건을 보관한 뒤 다시 해 보세요.')
      return
    }
    setTrial({ id: x.id, place })
    setPick(x.id)
  }
  const buyTrial = () => {
    if (!trial) return
    const x = furniture(trial.id)
    if (!x || balance < x.price) return
    const next = setPlacement(buyItem(progress, x.id, x.price), x.id, trial.place)
    setProgress(next)
    setTrial(null)
    say(`${x.name}을(를) ${fmt(x.price)}${GOLD}에 사서 배치했어요.`)
  }
  const cancelTrial = () => {
    setTrial(null)
    setPick(null)
  }
  const storeItem = (id: string) => {
    if (isFixed(id)) return
    if (trial?.id === id) return cancelTrial()
    const kids = Object.values(layout).some((p) => p.host === id)
    commit(id, null)
    setPick(null)
    say(kids ? `🗑 ${itemName(id)}과(와) 그 위 소품을 사무실에서 뺐어요. 보관함에서 다시 꺼낼 수 있어요.` : `🗑 ${itemName(id)}을(를) 사무실에서 뺐어요. 보관함에서 다시 꺼낼 수 있어요.`)
  }
  const flipItem = (id: string) => {
    const p = base[id]
    if (!p) return
    if (!commit(id, { ...p, flip: !p.flip })) say('자리가 좁아서 돌릴 수 없어요. 조금 옮긴 뒤 다시 해 보세요.')
  }


  // 꾹 눌러 옮기기: 물건을 0.4초 누르고 있으면 들어 올려지고(꾸미기 시작), 손을 떼지 않고 끌면 따라온다.
  // 짧게 끌면 평소처럼 화면이 움직이고, 꾸미기 중 짧게 누르면 그 물건을 고른다. 겹치는 곳에 놓으면 원래 자리로
  const LONG_MS = 420
  const live = useRef({ base, decor, commit, say })
  live.current = { base, decor, commit, say }
  const [lifted, setLifted] = useState<string | null>(null)
  useEffect(() => {
    const el = worldRef.current
    if (!el) return
    type G = { id: string; x0: number; y0: number; ox: number; oy: number; lifted: boolean; moved: boolean; place: Place; timer: number; mouse: boolean }
    let g: G | null = null
    const toWorld = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect()
      return { x: ((cx - r.left) / r.width) * ROOM.W, y: ((cy - r.top) / r.height) * ROOM.H }
    }
    const itemAt = (t: EventTarget | null) => (t as Element | null)?.closest?.('[data-id]')?.getAttribute('data-id') ?? null
    const begin = (id: string, cx: number, cy: number, mouse: boolean) => {
      const L = live.current
      const place = L.base[id]
      if (!place) return
      const w = toWorld(cx, cy)
      const a = anchorOf(L.base, place)
      g = { id, x0: cx, y0: cy, ox: w.x - a.sx, oy: w.y - a.sy, lifted: false, moved: false, place, mouse, timer: 0 }
      g.timer = window.setTimeout(() => {
        if (!g) return
        g.lifted = true
        zoom.hold.current = true
        if (!live.current.decor) {
          setSel(null)
          setShop(null)
          setDecor(true)
        }
        setPick(g.id)
        setLifted(g.id)
        navigator.vibrate?.(15)
      }, LONG_MS)
    }
    const move = (cx: number, cy: number) => {
      if (!g) return false
      if (!g.lifted) {
        if (Math.hypot(cx - g.x0, cy - g.y0) > 8) {
          clearTimeout(g.timer)
          g = null
        }
        return false
      }
      g.moved = true
      const w = toWorld(cx, cy)
      g.place = placeFromScreen(live.current.base, g.id, g.place, w.x - g.ox, w.y - g.oy)
      setDragging({ id: g.id, place: g.place })
      return true
    }
    const end = () => {
      if (!g) return
      const d = g
      g = null
      clearTimeout(d.timer)
      zoom.hold.current = false
      setDragging(null)
      setLifted(null)
      if (!d.lifted) {
        // 짧게 누르기: 꾸미기 중이면 그 물건을 고른다
        if (live.current.decor) setPick(d.id)
        return
      }
      if (d.moved && !live.current.commit(d.id, d.place)) live.current.say('다른 물건과 겹쳐서 원래 자리로 돌아갔어요.')
    }
    const ts = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        if (g && !g.lifted) {
          clearTimeout(g.timer)
          g = null
        }
        return
      }
      const id = itemAt(e.target)
      if (id) begin(id, e.touches[0].clientX, e.touches[0].clientY, false)
    }
    const tm = (e: TouchEvent) => {
      if (g?.lifted) e.preventDefault()
      if (move(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault()
    }
    const pd = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const id = itemAt(e.target)
      if (id) begin(id, e.clientX, e.clientY, true)
    }
    const pm = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && g?.mouse) move(e.clientX, e.clientY)
    }
    const pu = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && g?.mouse) end()
    }
    const menu = (e: Event) => {
      if (itemAt(e.target)) e.preventDefault()
    }
    el.addEventListener('touchstart', ts, { passive: true })
    el.addEventListener('touchmove', tm, { passive: false })
    el.addEventListener('touchend', end)
    el.addEventListener('touchcancel', end)
    el.addEventListener('pointerdown', pd)
    window.addEventListener('pointermove', pm)
    window.addEventListener('pointerup', pu)
    el.addEventListener('contextmenu', menu)
    return () => {
      el.removeEventListener('touchstart', ts)
      el.removeEventListener('touchmove', tm)
      el.removeEventListener('touchend', end)
      el.removeEventListener('touchcancel', end)
      el.removeEventListener('pointerdown', pd)
      window.removeEventListener('pointermove', pm)
      window.removeEventListener('pointerup', pu)
      el.removeEventListener('contextmenu', menu)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── 상점 ──
  const buy = () => {
    if (!ask || balance < ask.price) return
    setProgress(buyItem(progress, ask.id, ask.price))
    setBought(ask)
    setAsk(null)
  }
  const recommend = FURNITURE.filter((x) => x.price > 0 && !ownsItem(progress, x.id))
    .sort((a, b) => a.price - b.price)
    .slice(0, 3)

  // 그리기 순서: 벽 장식 → 러그 → (앞으로 올수록 나중에) 가구·동료
  const layers = roomItems(shownLayout, { movable: true, pick: decor ? pick : null, lifted, bad: dragBad, trial: trial?.id })
  for (const id of SEAT_IDS) {
    const key = MATE_PREFIX + id
    const m = shownLayout[key]
    const c = chars[id]
    const canTalk = !talkedToday(progress, id)
    // 앞쪽 동료의 이름표가 뒤쪽 동료 얼굴에 겹치면 발 아래로 내린다.
    const foot = proj(m.x!, m.y!)
    const tagBelow = foot.sy < ROOM.H - 40 && SEAT_IDS.some((other) => {
      const place = shownLayout[MATE_PREFIX + other]
      const behind = proj(place.x!, place.y!)
      return behind.sy < foot.sy && foot.sy - behind.sy < SPR_H + 20 && Math.abs(foot.sx - behind.sx) < 62
    })
    const node = (
      <button
        key={id}
        data-id={key}
        className={`o-mate ${sel === id ? 'on' : ''} ${decor && pick === key ? 'picked' : ''} ${lifted === key ? 'lifted' : ''} ${decor && pick === key && dragBad ? 'bad' : ''}`}
        style={footBox(m.x!, m.y!, MATE_BOX)}
        onClick={() => openFriend(id)}
        aria-label={`${c.name} 대화 열기`}
      >
        <span className={tagBelow ? 'o-name below' : 'o-name'}>
          {c.name}
          {canTalk && <i className="o-badge">…</i>}
        </span>
        <Sprite cfg={c} talking={sel === id && speaking} mood={sel === id ? mood : undefined} flip={m.flip} className="o-sprite" />
      </button>
    )
    layers.push({ key, y: m.x! + m.y!, node })
  }
  layers.sort((a, b) => a.y - b.y)

  // ── 꾸미기 아래 패널: 고른 물건 조작 또는 보관함 ──
  const pickPlace = pick ? base[pick] : undefined
  const pickKind = pick ? kindOf(pick) : null
  const trialItem = trial && trial.id === pick ? furniture(trial.id) : null
  const ownedIds = [...FURNITURE.filter((x) => ownsItem(progress, x.id)).map((x) => x.id), ...MEMENTOS.filter((m) => earned.has(m.id)).map((m) => m.id)]
  const invIds = ownedIds.filter((id) => {
    const k = kindOf(id)
    return inv === 'floor' ? k === 'floor' || k === 'rug' : k === inv
  })
  const stored = (k: typeof inv) => ownedIds.filter((id) => !layout[id] && (k === 'floor' ? kindOf(id) === 'floor' || kindOf(id) === 'rug' : kindOf(id) === k)).length
  const HINT: Record<string, string> = {
    floor: '꾹 누른 채로 끌어서 옮겨요. 다른 가구나 동료와 겹치는 곳에는 놓을 수 없어요.',
    rug: '꾹 누른 채로 끌어서 옮겨요. 러그는 가구 밑에도 깔 수 있어요.',
    wall: '꾹 누른 채로 끌어서 왼쪽·오른쪽 벽 어디든 걸어요. 창문 위에는 걸 수 없어요.',
    small: '꾹 누른 채로 끌어서 책상·선반 위 빈자리에 올려요.',
    mate: '꾹 누른 채로 끌어서 서 있을 자리를 옮겨요. ↔로 보는 방향을 바꿔요.',
  }
  const decorPanel = (
    <section className="o-actions o-decor">
      {pick && pickPlace ? (
        <div className="o-pickbar">
          <div className="o-pick-head">
            <span className="o-pick-art">
              {pickKind === 'mate' ? <Sprite cfg={chars[pick.slice(MATE_PREFIX.length)]} className="o-pick-spr" /> : <ItemArt name={itemArt(pick)} className="o-tile-art" />}
            </span>
            <div>
              <b>
                {nameOf(pick)}
                {trialItem && <em className="o-trial-chip">미리보기</em>}
              </b>
              <small>{HINT[pickKind ?? 'floor']}</small>
            </div>
          </div>
          {trialItem ? (
            <div className="o-btns">
              <button className="ghost" onClick={cancelTrial}>
                그만두기
              </button>
              <button className="primary" disabled={balance < trialItem.price} onClick={buyTrial}>
                {balance < trialItem.price ? `${fmt(trialItem.price - balance)}${GOLD} 부족해요` : `${fmt(trialItem.price)}${GOLD}로 사서 배치`}
              </button>
            </div>
          ) : (
            <div className={`o-btns ${(pickKind === 'floor' || pickKind === 'rug') && !isFixed(pick) ? 'three' : ''}`}>
              {(pickKind === 'floor' || pickKind === 'rug' || pickKind === 'mate') && (
                <button className="ghost" onClick={() => flipItem(pick)}>
                  ↔ 돌리기
                </button>
              )}
              {!isFixed(pick) && (
                <button className="ghost" onClick={() => storeItem(pick)}>
                  🗑 삭제
                </button>
              )}
              <button className="primary" onClick={() => setPick(null)}>
                다 옮겼어요
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <p className="o-decor-help">
            🛋️ <b>꾸미기 중</b> · 물건을 <b>꾹 누르면</b> 들어 올려져요. 그대로 끌어서 놓고, 짧게 누르면 돌리기·삭제를 할 수 있어요.
          </p>
          <div className="o-tabs three">
            {(
              [
                ['floor', '바닥 가구'],
                ['wall', '벽 장식'],
                ['small', '소품·기념품'],
              ] as const
            ).map(([k, label]) => (
              <button key={k} className={inv === k ? 'on' : ''} onClick={() => setInv(k)}>
                {label}
                {stored(k) > 0 && <i className="o-count">{stored(k)}</i>}
              </button>
            ))}
          </div>
          <ul className="o-pick">
            {invIds.map((id) => (
              <li key={id}>
                <button className={`o-tile ${layout[id] ? '' : 'stored'}`} onClick={() => (layout[id] ? setPick(id) : takeOut(id))}>
                  <ItemArt name={itemArt(id)} className="o-tile-art" />
                  <b>{itemName(id)}</b>
                  {layout[id] ? <i className="o-tag">배치 중</i> : <i className="o-tag gray">보관 중 · 꺼내기</i>}
                </button>
              </li>
            ))}
            {invIds.length === 0 && <li className="o-none">{inv === 'small' ? '아직 소품이 없어요.' : '아직 보유한 물건이 없어요. 상점에서 둘러보세요.'}</li>}
          </ul>
          <button className="ghost" onClick={() => setShop('furniture')}>
            🛒 아이템 상점 열기
          </button>
        </>
      )}
    </section>
  )

  return (
    <div className="office">
      <header className="office-head">
        <div>
          <h1>사무실</h1>
          <p>동료와 함께 성장하는 공간</p>
        </div>
        <span className="o-gold">
          <PixelArt name="i_coin" className="office-icon" /> {fmt(balance)}
          {GOLD}
        </span>
      </header>

      <div
        className={`o-scene ${decor ? 'decor' : ''} ${zoom.pannable ? 'zoomed' : ''} ${full ? 'full' : ''}`}
        ref={zoom.box}
        style={full ? { height: fullH || undefined } : { aspectRatio: `${ROOM.W} / ${ROOM.H}` }}
      >
        <div
          className="o-world"
          ref={worldRef}
          style={
            {
              width: zoom.base.w || '100%',
              height: zoom.base.h || '100%',
              backgroundImage: `url(${roomBg})`,
              transform: `translate(${zoom.view.x}px, ${zoom.view.y}px) scale(${zs})`,
              '--zs': zs,
            } as React.CSSProperties
          }
        >
          {layers.map((l) => l.node)}
          {decor && pick && base[pick] && !dragging && !lifted && (() => {
            const k = kindOf(pick)
            const bx =
              k === 'mate'
                ? (() => {
                    const q = proj(base[pick].x!, base[pick].y!)
                    return { left: q.sx - MATE_BOX.ax, top: q.sy - MATE_BOX.ay - 9, w: MATE_BOX.w, h: MATE_BOX.h }
                  })()
                : artBox(base, pick, base[pick])
            const isTrial = trial?.id === pick
            return (
              <div className="o-float" style={{ left: `${((bx.left + bx.w / 2) / ROOM.W) * 100}%`, top: `${(bx.top / ROOM.H) * 100}%` }}>
                {(k === 'floor' || k === 'rug' || k === 'mate') && (
                  <button onClick={() => flipItem(pick)} aria-label="돌리기">
                    ↔
                  </button>
                )}
                {!isFixed(pick) && (
                  <button className="del" onClick={() => (isTrial ? cancelTrial() : storeItem(pick))} aria-label={isTrial ? '그만두기' : '삭제'}>
                    🗑
                  </button>
                )}
                <button onClick={() => setPick(null)} aria-label="선택 끝">
                  ✓
                </button>
              </div>
            )
          })()}
        </div>
        <div className="o-zoom">
          <button onClick={zoom.zoomIn} disabled={zs >= ZOOM_MAX - 0.01} aria-label="확대">
            +
          </button>
          <button onClick={zoom.zoomOut} disabled={zs <= zoom.minS + 0.01} aria-label="축소">
            −
          </button>
          {Math.abs(zs - 1) > 0.001 && (
            <button onClick={zoom.reset} aria-label="원래 크기" className="o-zoom-reset">
              ⤢
            </button>
          )}
        </div>
        {!decor && !sel && Math.abs(zs - 1) <= 0.001 && <div className="o-hint">👆 동료를 눌러 이야기해요 · 물건은 꾹 눌러 옮겨요</div>}
      </div>

      {decor && (
        <div className="o-decor-bar out">
          <span>{trial ? '구매 전 미리보기 · 끌어서 자리를 정해 보세요' : pick ? `${itemName(pick)} · 꾹 눌러 끌어서 옮겨요` : '물건을 꾹 눌러 옮기거나 아래에서 꺼내요'}</span>
          <button className="primary small" onClick={endDecor}>
            꾸미기 끝
          </button>
        </div>
      )}

      {!decor && full && (
        <button className="o-dock" onClick={() => setFull(false)} {...swipe}>
          <i className="o-dock-grip" />
          <span>︿ 꾸미기 · 아이템 상점 열기</span>
        </button>
      )}

      {!decor && !full && (
        <section className="o-actions">
          <button className="o-panel-grip" onClick={() => setFull(true)} {...swipe} aria-label="아래로 내려 사무실만 보기">
            <i />
            <small>아래로 내려 사무실만 보기</small>
          </button>
          <div className="o-btns three">
            <button className="ghost" onClick={() => setEditSeat('lead')}>
              <PixelArt name="i_clip" className="office-icon" /> 동료 꾸미기
            </button>
            <button className="ghost" onClick={() => startDecor()}>
              <PixelArt name="icon_desk" className="office-icon" /> 가구 배치
            </button>
            <button className="primary" onClick={() => setShop('furniture')}>
              <PixelArt name="i_coin" className="office-icon" /> 아이템 상점
            </button>
          </div>
          {recommend.length > 0 && (
            <>
              <small className="o-sub">추천 가구</small>
              <ul className="o-reco">
                {recommend.map((x) => (
                  <li key={x.id}>
                    <button
                      onClick={() => {
                        setShop('furniture')
                        setAsk(x)
                      }}
                    >
                      <ItemArt name={x.art} className="o-reco-art" />
                      <b>{x.name}</b>
                      <small>
                        {fmt(x.price)}
                        {GOLD}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button className="o-memo-link" onClick={() => setShop('memento')}>
            <PixelArt name="m_gold" className="office-icon" /> 기념품 {earned.size}/{MEMENTOS.length} · 프로젝트 성과와 공동 목표로 받아요
          </button>
        </section>
      )}

      {decor && decorPanel}

      {editSeat && (
        <MateEditor
          progress={progress}
          initialSeat={editSeat}
          onClose={() => setEditSeat(null)}
          onSave={(next, seats) => {
            setProgress(next)
            say(`${seats.map((s) => matesOf(next)[s].name).join(', ')}의 새 모습을 저장했어요`)
          }}
        />
      )}

      {/* ── 동료 패널 ── */}
      {f && sel && (
        <>
          <div className="o-dim" onClick={closePanel} />
          <div className="o-sheet" ref={sheetRef} role="dialog" aria-label={`${chars[sel].name} 프로필`}>
            <button className="o-grip" onClick={closePanel} aria-label="닫기" />
            <div className="o-prof">
              <div key={fx?.key} className={`o-portrait ${fx ? 'got' : ''}`}>
                <Sprite cfg={chars[sel]} talking={speaking} mood={mood} className="o-portrait-spr" />
              </div>
              {fx && (
                <div key={`fx${fx.key}`} className={`g-fx ${fx.like ? 'like' : ''}`} aria-hidden="true">
                  <b>{fx.emoji}</b>
                  {(fx.like ? ['✨', '🎉', '⭐', '✨', '🎊', '⭐', '✨', '🎉'] : ['✨', '⭐', '✨', '⭐']).map((e, i, all) => (
                    <i key={i} style={{ '--a': `${(360 / all.length) * i}deg` } as React.CSSProperties}>
                      <span>{e}</span>
                    </i>
                  ))}
                </div>
              )}
              <div className="o-prof-text">
                <div className="o-prof-name">
                  <b>{chars[sel].name}</b>
                  <span className="o-stage">{bond.name}</span>
                  <button className="me-open" onClick={() => (closePanel(), setEditSeat(sel))}>
                    <PixelArt name="i_clip" className="office-icon" /> 꾸미기
                  </button>
                </div>
                <small>
                  {seatLabel(sel)} · {personaOf(f.id)?.label}
                </small>
                <small className="o-spec">전문 분야 · {f.specialty}</small>
                <div className="o-tw">
                  <div className="o-tw-bar">
                    <i style={{ width: `${Math.min(100, bond.next ? ((pts - bond.min) / (bond.next - bond.min)) * 100 : 100)}%` }} />
                  </div>
                  <small>
                    팀워크 <b>{pts}</b>
                    {bond.next ? ` · 다음 단계까지 ${bond.next - pts}` : ' · 최고 단계'}
                  </small>
                </div>
              </div>
            </div>

            <div className="o-bubble">
              <span className="o-who">{line?.who === 'me' ? '나' : chars[line?.who ?? sel]?.name}</span>
              <p aria-hidden>{visible}<span className="untyped">{text.slice(visible.length)}</span></p>
              <span className="cq-reader" aria-live="polite" aria-atomic="true">{line?.who === 'me' ? '나' : chars[sel].name} {text}</span>
              {(typing || hasNext) && (
                <button className="office-next" onClick={tapBubble}>{typing ? '문장 바로 보기' : '다음 대사'} ▶</button>
              )}
              {pop && (
                <span key={pop.key} className="o-pop">
                  {pop.text}
                </span>
              )}
            </div>

            <div className="o-acts two">
              <button className="o-act chat" onClick={talk}>
                <svg className="office-icon" viewBox="0 0 16 16" aria-hidden shapeRendering="crispEdges">
                  <path fill="#254579" d="M2 1h12v1h1v10H8v1H7v1H6v1H4v-3H1V2h1z" />
                  <path fill="#c2e5ff" d="M2 3h12v8H7v1H6v1H5v-2H2z" />
                  <path fill="#254579" d="M4 6h2v2H4zm3 0h2v2H7zm3 0h2v2h-2z" />
                </svg>
                <b>이야기</b>
              </button>
              <button
                className={`o-act gift ${mode === 'gift' ? 'on' : ''}`}
                onClick={() => setMode(mode === 'gift' ? 'main' : 'gift')}
              >
                <svg className="office-icon" viewBox="0 0 16 16" aria-hidden shapeRendering="crispEdges">
                  <path fill="#8a3a46" d="M3 1h4v1h2V1h4v3h2v5h-1v6H2V9H1V4h2z" />
                  <path fill="#f37f87" d="M2 5h12v3H2zm1 4h10v5H3z" />
                  <path fill="#ffe285" d="M4 2h2v1h1v1H4zm8 0h-2v1H9v1h3zM7 5h2v9H7z" />
                </svg>
                <b>선물</b>
              </button>
            </div>

            {mode === 'gift' && <GiftPanel key={sel} progress={progress} seat={sel} friend={f} balance={balance} showLikes={bond.idx >= 1} onGive={give} />}

            {mode === 'main' && (
              <>
                <h3 className="o-h3">공동 기념품</h3>
                <ul className="o-track">
                  {MEMENTOS.filter((m) => m.team).map((m) => (
                    <li key={m.id} className={earned.has(m.id) ? 'ok' : ''}>
                      <div className="o-prop">
                        <PixelArt name={m.art} className="o-prop-art" />
                        <span>
                          <b>{m.name}</b>
                          <br />
                          {m.how}
                        </span>
                        <small className="o-prop-state">{earned.has(m.id) ? '✓ 받음' : '🔒'}</small>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="o-hint2">팀워크 단계: {BONDS.map((b) => `${b.name} ${b.min}`).join(' · ')}</p>
                <p className="o-hint2">
                  팀워크 올리기: 이야기하기(동료별 하루 1번 +{TALK_POINTS}) · 함께한 프로젝트 완료(+{PROJECT_POINTS}) · 선물하기(가격 10G당 1, 좋아하는 것은 추가 보너스)
                  <br />
                  {(() => {
                    const x = teamworkParts(progress, sel)
                    return `지금까지: 선물 ${x.snack} · 대화 ${x.talk} · 프로젝트 ${x.project}`
                  })()}
                </p>
              </>
            )}
          </div>
        </>
      )}

      {/* ── 상점 ── */}
      {shop && (
        <div className="modal o-shop" onClick={() => (setShop(null), setAsk(null), setBought(null))}>
          <div className="modal-body wide" onClick={(e) => e.stopPropagation()}>
            <div className="o-shop-top">
              <div className="o-shop-head">
                <h3>아이템 상점</h3>
                <span className="o-gold dark">
                  {fmt(balance)}
                  {GOLD}
                </span>
                <button className="o-shop-close" onClick={() => (setShop(null), setAsk(null), setBought(null))} aria-label="상점 닫기">
                  ✕
                </button>
              </div>
              <div className="o-tabs">
                <button className={shop === 'furniture' ? 'on' : ''} onClick={() => setShop('furniture')}>
                  가구·소품
                </button>
                <button className={shop === 'memento' ? 'on' : ''} onClick={() => setShop('memento')}>
                  기념품 {earned.size}/{MEMENTOS.length}
                </button>
              </div>
            </div>
            {shop === 'furniture' &&
              GROUPS.map((g) => (
                <div key={g} className="o-shop-group">
                  <h4>{g}</h4>
                  <ul className="o-pick">
                    {FURNITURE.filter((x) => x.group === g).map((x) => {
                      const own = ownsItem(progress, x.id)
                      const on = !!layout[x.id]
                      return (
                        <li key={x.id}>
                          <button className={`o-tile ${ask?.id === x.id ? 'on' : ''}`} onClick={() => (setBought(null), setAsk(x))}>
                            <ItemArt name={x.art} className="o-tile-art" />
                            <b>{x.name}</b>
                            {on ? (
                              <i className="o-tag">배치 중</i>
                            ) : own ? (
                              <i className="o-tag gray">{x.price === 0 ? '기본 · 보관 중' : '보관 중'}</i>
                            ) : (
                              <small className={balance < x.price ? 'poor' : ''}>
                                {fmt(x.price)}
                                {GOLD}
                              </small>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            {shop === 'memento' && (
              <>
                <p className="muted small-note">기념품은 살 수 없어요. 프로젝트 성과와 세 동료가 함께 이루는 공동 목표로 받고, 꾸미기에서 선반 위에 전시해요.</p>
                <ul className="o-pick">
                  {MEMENTOS.map((m) => {
                    const got = earned.has(m.id)
                    return (
                      <li key={m.id}>
                        <div className={`o-tile ${got ? '' : 'locked'}`}>
                          <PixelArt name={m.art} className="o-tile-art" />
                          <b>{got ? m.name : '???'}</b>
                          <small>
                            {m.team && '공동 · '}
                            {m.how}
                          </small>
                          {got && layout[m.id] && <i className="o-tag">전시 중</i>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
            {ask && (
              <div className="o-buy">
                <div>
                  <b>{ask.name}</b>
                  <small>
                    {ask.desc}
                    {ask.kind === 'wall' ? ' · 벽에 거는 장식' : ask.kind === 'small' ? ' · 책상·선반 위에 올리는 소품' : ''}
                  </small>
                </div>
                {ownsItem(progress, ask.id) ? (
                  <div className="o-buy-btns one">
                    <button className="primary" onClick={() => (setShop(null), setAsk(null), startDecor(), layout[ask.id] ? setPick(ask.id) : takeOut(ask.id))}>
                      {layout[ask.id] ? '사무실에서 옮기기' : '보관함에서 꺼내 놓기'}
                    </button>
                  </div>
                ) : (
                  <div className="o-buy-btns">
                    <button className="ghost" onClick={() => tryOn(ask)}>
                      🪄 미리 놓아 보기
                    </button>
                    <button className="o-share" disabled={balance < ask.price} onClick={buy}>
                      {balance < ask.price ? `${fmt(ask.price - balance)}${GOLD} 부족해요` : `${fmt(ask.price)}${GOLD}로 구매`}
                    </button>
                  </div>
                )}
              </div>
            )}
            {bought && (
              <div className="o-buy done">
                <div>
                  <b>{bought.name}을(를) 샀어요!</b>
                  <small>보관함에 넣어 뒀어요. 꾸미기에서 언제든 꺼내 놓을 수 있어요.</small>
                </div>
                <button className="primary" onClick={() => (setBought(null), setShop(null), startDecor(), takeOut(bought.id))}>
                  바로 배치하기
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
