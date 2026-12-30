import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import '../office-view.css'
import { useSheet } from './useSheet'
import { useTyping } from './useTyping'
import roomBg from '../assets/office/room.png'
import viewCity from '../assets/office-view/city.png'
import viewCloud from '../assets/office-view/cloud.png'
import viewFrame from '../assets/office-view/frame.png'
import { DESK_SEATS, FURNITURE, GROUPS, MEMENTOS, furniture, memento, recommendFurniture, rollDice, type Furniture } from '../data/office'
import { anchorOf, artBox, artOf, canPlace, depthOf, findFree, isFixed, isMate, kindOf, MATE_PREFIX, placeFromScreen, proj, type Layout, type Place } from '../data/officeLayout'
import { ROOM } from '../data/officeSprites'
import { renameMates, type SeatId } from '../data/cast'
import { charsOf, personaOf, SEAT_IDS, seatLabel } from '../data/mates'
import { BONDS, friend, GOLD, TALK_POINTS, PROJECT_POINTS, bondOf, giftPoints, giftReplies, likesItem, type GiftItem } from '../data/rewards'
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
import { ItemArt, PixelArt } from './Art'
import { GiftPanel } from './GiftPanel'
import { CoinChip, Icon, Price, TopBar } from './Kit'
import { MateEditor } from './MateEditor'
import { FACE_VIEW, Sprite } from './Sprite'
import { useZoom, ZOOM_MAX } from './useZoom'

const fmt = (n: number) => n.toLocaleString('ko-KR')
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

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
/**
 * 동료 크기(방 좌표 단위). 캐릭터 도트(60×86)가 가구 도트와 1:1이 되는 크기가 기본이고,
 * 휴대폰처럼 방이 작게 보일 때는 화면에서 50px보다 작아지지 않게 키운다
 */
const mateBox = (sceneWidth: number) => {
  const h = Math.max(43, sceneWidth ? (50 * ROOM.W) / sceneWidth : 0)
  const w = (h * 60) / 86
  return { w, h, ax: w / 2, ay: h - 1 }
}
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

/**
 * 고른 물건 옆에 뜨는 작은 조작 창. 물건(동료는 이름표까지) 위에 두고,
 * 이름표·동료·확대 버튼·장면 끝에 걸리면 아래, 옆 순서로 옮긴다. 확대해도 크기가 같도록 방 바깥에 그린다
 */
function MoveTools({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  // 끌거나 확대할 때마다 물건 위치가 바뀌므로 그릴 때마다 자리를 다시 잡는다
  useLayoutEffect(() => {
    const el = ref.current
    const scene = el?.parentElement
    const target = scene?.querySelector('.picked')
    if (!el || !scene || !target) return
    const o = scene.getBoundingClientRect()
    const rects = (root: Element, q: string) => [...root.querySelectorAll(q)].map((e) => e.getBoundingClientRect())
    const own = [target.getBoundingClientRect(), ...rects(target, '.o-name, .o-trial-tag')]
    const box = {
      l: Math.min(...own.map((r) => r.left)) - o.left,
      r: Math.max(...own.map((r) => r.right)) - o.left,
      t: Math.min(...own.map((r) => r.top)) - o.top,
      b: Math.max(...own.map((r) => r.bottom)) - o.top,
    }
    const w = el.offsetWidth
    const h = el.offsetHeight
    // 확대한 화면에서 물건이 밖으로 나가면 창도 숨긴다(아래 패널에 같은 버튼이 있다)
    el.style.visibility = box.r < 0 || box.l > o.width || box.b < 0 || box.t > o.height ? 'hidden' : ''
    const GAP = 6
    const x = (box.l + box.r - w) / 2
    const y = (box.t + box.b - h) / 2
    const inside = (n: number, max: number, pad: number) => Math.max(pad, Math.min(max - pad, n))
    const zooms = rects(scene.parentElement!, '.o-zoom')
    // 확대 버튼 왼쪽까지만 쓰는 자리
    const free = Math.min(x, ...zooms.map((r) => r.left - o.left - 8 - w))
    // [왼쪽, 위, 물건에서 더 떨어진 거리]. 먼 자리는 가까운 곳이 이름표나 동료에 걸릴 때만 쓴다
    const spots = [
      ...[0, 8, 24, 48].flatMap((far) => [
        [x, box.t - GAP - h - far, far],
        [free, box.t - GAP - h - far, far],
        [x, box.b + GAP + far, far],
        [free, box.b + GAP + far, far],
      ]),
      [box.l - GAP - w, y, 0],
      [box.r + GAP, y, 0],
    ].map(([l, t, far]) => [inside(l, o.width - w, 12), inside(t, o.height - h, 8), far])
    const over = (l: number, t: number, r: { left: number; right: number; top: number; bottom: number }, pad: number) =>
      Math.max(0, Math.min(l + w + pad, r.right - o.left) - Math.max(l - pad, r.left - o.left)) *
      Math.max(0, Math.min(t + h + pad, r.bottom - o.top) - Math.max(t - pad, r.top - o.top))
    const names = rects(scene, '.o-name, .o-trial-tag')
    const people = rects(scene, '.o-mate:not(.picked)')
    const cost = ([l, t, far]: number[]) =>
      25 * far + own.reduce((n, r) => n + over(l, t, r, 0), 0) + people.reduce((n, r) => n + 4 * over(l, t, r, 0), 0) + names.reduce((n, r) => n + 100 * over(l, t, r, 2), 0) + zooms.reduce((n, r) => n + 100 * over(l, t, r, 8), 0)
    const best = spots.reduce((p, q) => (cost(q) < cost(p) ? q : p))
    el.style.left = `${best[0]}px`
    el.style.top = `${best[1]}px`
  })
  return (
    <div className="o-float" ref={ref}>
      {children}
    </div>
  )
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
        <div key={m.id} className="o-mate mini" style={footBox(m.x, m.y, mateBox(0))}>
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
}: {
  progress: Progress
  setProgress: (p: Progress) => void
}) {
  const [sel, setSel] = useState<SeatId | null>(null)
  const [mode, setMode] = useState<'main' | 'gift'>('main')
  const [bubble, setBubble] = useState<Bubble>(null)
  const [shown, setShown] = useState(0)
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
  const [dice] = useState(rollDice)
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
  /** 방과 바깥 풍경이 함께 쓰는 크기와 위치 */
  const fit = {
    width: zoom.base.w || '100%',
    height: zoom.base.h || '100%',
    transform: `translate(${zoom.view.x}px, ${zoom.view.y}px) scale(${zs})`,
  }
  const mateSize = mateBox(zoom.base.w)
  const toTop = () => sheetRef.current?.scrollTo({ top: 0, behavior: 'smooth' })

  const balance = goldBalance(progress)
  const earned = earnedMementos(progress)
  const mates = useMemo(() => matesOf(progress), [progress])
  const chars = useMemo(() => charsOf(mates), [mates])
  const nameOf = (id: string) => (isMate(id) ? (chars[id.slice(MATE_PREFIX.length)]?.name ?? '') : itemName(id))

  const [editSeat, setEditSeat] = useState<SeatId | null>(null)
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
  const typing = shown < text.length
  useLayoutEffect(() => setShown(0), [text, bubble, sel])
  const finishTyping = useTyping(line?.who, text, bubble, shown, setShown, 26)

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
  // 동료 패널을 닫을 때 아래로 내려가며 닫히고, 손잡이를 끌어서도 닫을 수 있게
  const panel = useSheet(closePanel, finishTyping)

  /** 새로 받은 기념품·올라간 팀워크 단계 알림 */
  const afterGain = (next: Progress) => {
    if (!sel) return
    const was = earnedMementos(progress)
    const got = [...earnedMementos(next)].filter((m) => !was.has(m))
    const stage = bondOf(teamwork(next, sel))
    if (got.length) say(`기념품을 받았어요: ${got.map((m) => memento(m)?.name).join(', ')}`)
    else if (stage.idx > bond.idx) say(`${chars[sel].name}: "${stage.name}" 단계가 됐어요!`)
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
    if (!gained) say('오늘 이야기 팀워크는 이미 받았어요.')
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
    if (typing) return finishTyping()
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
    say(kids ? `${itemName(id)}과(와) 그 위 소품을 보관함에 넣었어요.` : `${itemName(id)}을(를) 보관함에 넣었어요.`)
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
  const recommend = recommendFurniture((id) => ownsItem(progress, id), dice)

  // 그리기 순서: 벽 장식 → 러그 → (앞으로 올수록 나중에) 가구·동료
  const layers = roomItems(shownLayout, { movable: true, pick: decor ? pick : null, lifted, bad: dragBad, trial: trial?.id })
  for (const id of SEAT_IDS) {
    const key = MATE_PREFIX + id
    const m = shownLayout[key]
    const c = chars[id]
    const canTalk = !talkedToday(progress, id)
    const node = (
      <button
        key={id}
        data-id={key}
        className={`o-mate ${sel === id ? 'on' : ''} ${decor && pick === key ? 'picked' : ''} ${lifted === key ? 'lifted' : ''} ${decor && pick === key && dragBad ? 'bad' : ''}`}
        style={footBox(m.x!, m.y!, mateSize)}
        onClick={() => openFriend(id)}
        aria-label={`${c.name}와 이야기하기`}
      >
        <span className="o-name">
          {c.name}
          {canTalk && (
            <i className="o-badge">
              <Icon name="dots" size={14} width={3.6} />
            </i>
          )}
        </span>
        <Sprite cfg={c} talking={sel === id && typing} flip={m.flip} className="o-sprite" />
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
    floor: '꾹 눌러 끌어서 옮겨요.',
    rug: '꾹 눌러 끌어서 옮겨요. 가구 밑에도 깔 수 있어요.',
    wall: '꾹 눌러 끌어서 옮겨요. 창문 위에는 걸 수 없어요.',
    small: '꾹 눌러 끌어서 책상·선반 위에 올려요.',
    mate: '꾹 눌러 끌어서 옮겨요.',
  }
  const decorPanel = (
    <section className="card o-actions o-decor">
      {pick && pickPlace ? (
        <div className="o-pickbar">
          <div className="o-pick-head">
            <span className="o-pick-art">
              {pickKind === 'mate' ? <Sprite cfg={chars[pick.slice(MATE_PREFIX.length)]} className="o-pick-spr" /> : <ItemArt name={itemArt(pick)} className="o-tile-art" />}
            </span>
            <div>
              <b>
                {nameOf(pick)}
                {trialItem && <em className="g-tag">미리보기</em>}
              </b>
              <small>{HINT[pickKind ?? 'floor']}</small>
            </div>
          </div>
          {trialItem ? (
            <div className="g-btns">
              <button className="ghost" onClick={cancelTrial}>
                그만두기
              </button>
              <button className="primary" disabled={balance < trialItem.price} onClick={buyTrial}>
                {balance < trialItem.price ? `${fmt(trialItem.price - balance)}${GOLD} 부족해요` : `${fmt(trialItem.price)}${GOLD}로 사서 배치`}
              </button>
            </div>
          ) : (
            <div className={`g-btns ${(pickKind === 'floor' || pickKind === 'rug') && !isFixed(pick) ? 'three' : ''}`}>
              {(pickKind === 'floor' || pickKind === 'rug' || pickKind === 'mate') && (
                <button className="ghost" onClick={() => flipItem(pick)}>
                  <Icon name="turn" size={18} />
                  돌리기
                </button>
              )}
              {!isFixed(pick) && (
                <button className="danger" onClick={() => storeItem(pick)}>
                  삭제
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
            물건을 <b>꾹 눌러 끌면</b> 옮겨지고, 짧게 누르면 돌리거나 삭제할 수 있어요.
          </p>
          <div className="g-tabs in">
            {(
              [
                ['floor', '바닥 가구'],
                ['wall', '벽 장식'],
                ['small', '소품·기념품'],
              ] as const
            ).map(([k, label]) => (
              <button key={k} className={inv === k ? 'on' : ''} onClick={() => setInv(k)}>
                {label}
                {stored(k) > 0 && <em className="g-num o-count">{stored(k)}</em>}
              </button>
            ))}
          </div>
          <ul className="o-pick">
            {invIds.map((id) => (
              <li key={id}>
                <button className={`o-tile ${layout[id] ? '' : 'stored'}`} onClick={() => (layout[id] ? setPick(id) : takeOut(id))}>
                  <ItemArt name={itemArt(id)} className="o-tile-art" />
                  <b>{itemName(id)}</b>
                  {layout[id] ? <em className="g-tag ok">배치 중</em> : <em className="g-tag">보관 중 · 꺼내기</em>}
                </button>
              </li>
            ))}
            {invIds.length === 0 && <li className="o-none">{inv === 'small' ? '아직 소품이 없어요.' : '아직 보유한 물건이 없어요.'}</li>}
          </ul>
          <button className="ghost" onClick={() => setShop('furniture')}>
            아이템 상점 열기
          </button>
        </>
      )}
    </section>
  )

  return (
    <div className="office g-page">
      <TopBar title="사무실" icon="office">
        <CoinChip n={balance} />
      </TopBar>

      <div className="o-room">
        <div
          className={`o-scene ${decor ? 'decor' : ''} ${zoom.pannable ? 'zoomed' : ''} ${full ? 'full' : ''}`}
          ref={zoom.box}
          style={full ? { height: fullH || undefined } : { aspectRatio: `${ROOM.W} / ${ROOM.H}` }}
        >
          <div className="o-view" style={fit} aria-hidden="true">
            <img src={viewCity} alt="" className="o-view-city" />
            <span className="o-view-sky">
              <img src={viewCloud} alt="" />
            </span>
            <img src={viewFrame} alt="" className="o-view-frame" />
          </div>
          <div
            className="o-world"
            ref={worldRef}
            style={
              {
                ...fit,
                backgroundImage: `url(${roomBg})`,
                '--zs': zs,
              } as React.CSSProperties
            }
          >
            {layers.map((l) => l.node)}
          </div>
          {decor && pick && pickPlace && !dragging && !lifted && (
            <MoveTools>
              {(pickKind === 'floor' || pickKind === 'rug' || pickKind === 'mate') && (
                <button onClick={() => flipItem(pick)} aria-label="돌리기">
                  <Icon name="turn" size={18} width={2} />
                </button>
              )}
              {!isFixed(pick) && (
                <button className={trialItem ? 'cancel' : 'del'} onClick={() => (trialItem ? cancelTrial() : storeItem(pick))} aria-label={trialItem ? '그만두기' : '삭제'}>
                  <Icon name={trialItem ? 'close' : 'trash'} size={18} width={2} />
                </button>
              )}
              <button className="done" onClick={() => setPick(null)} aria-label="선택 끝">
                <Icon name="check" size={14} width={3} />
              </button>
            </MoveTools>
          )}
        </div>
        <div className="o-zoom">
          <button className="ghost" onClick={zoom.zoomIn} disabled={zs >= ZOOM_MAX - 0.01} aria-label="확대">
            <Icon name="plus" size={18} />
          </button>
          <button className="ghost" onClick={zoom.zoomOut} disabled={zs <= zoom.minS + 0.01} aria-label="축소">
            <Icon name="minus" size={18} />
          </button>
          {Math.abs(zs - 1) > 0.001 && (
            <button onClick={zoom.reset} aria-label="원래 크기" className="ghost">
              <Icon name="fit" size={18} />
            </button>
          )}
        </div>
        {!decor && !sel && Math.abs(zs - 1) <= 0.001 && <div className="o-hint">동료를 눌러 이야기해요 · 물건은 꾹 눌러 옮겨요</div>}
      </div>

      {decor && (
        <div className="o-decor-bar out">
          <span>{trial ? '구매 전 미리보기' : pick ? nameOf(pick) : '꾸미기 중'}</span>
          <button className="primary small" onClick={endDecor}>
            꾸미기 끝
          </button>
        </div>
      )}

      {!decor && full && (
        <button className="card o-dock" onClick={() => setFull(false)} {...swipe}>
          <i className="o-dock-grip" />
          <span>꾸미기 · 아이템 상점 열기</span>
        </button>
      )}

      {!decor && !full && (
        <section className="card g-lift o-actions">
          <button className="o-panel-grip" onClick={() => setFull(true)} {...swipe} aria-label="아래로 내려 사무실만 보기">
            <i />
            <small>아래로 내려 사무실만 보기</small>
          </button>
          <div className="g-btns three o-main">
            <button className="ghost" onClick={() => setEditSeat('lead')}>
              <Sprite cfg={chars.lead} view={FACE_VIEW} still />
              동료 꾸미기
            </button>
            <button className="ghost" onClick={() => startDecor()}>
              <ItemArt name="sofa" />
              가구 배치
            </button>
            <button className="primary" onClick={() => setShop('furniture')}>
              <ItemArt name="vending" />
              아이템 상점
            </button>
          </div>
          {recommend.length > 0 && (
            <>
              <h2 className="o-sub">추천 가구</h2>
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
                      <Price n={x.price} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <button className="g-row o-memo-link" onClick={() => setShop('memento')}>
            <span className="g-pic">
              <ItemArt name="m_gold" />
            </span>
            <span className="g-row-text">
              <b>
                기념품 {earned.size}/{MEMENTOS.length}
              </b>
            </span>
            <Icon name="right" size={18} className="g-chev" />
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
          <div className="o-dim" ref={panel.back} onClick={panel.close} />
          <div
            className="o-sheet"
            ref={(el) => {
              sheetRef.current = el
              panel.sheet(el)
            }}
            role="dialog"
            aria-label={`${chars[sel].name} 프로필`}
          >
            <button className="o-grip" onClick={panel.close} aria-label="닫기" {...panel.grab} />
            <div className="o-prof">
              <div key={fx?.key} className={`o-portrait ${fx ? 'got' : ''}`}>
                <Sprite cfg={chars[sel]} talking={typing} className="o-portrait-spr" />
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
                  <span className="g-tag ok">{bond.name}</span>
                  <button className="ghost small me-open" onClick={() => (closePanel(), setEditSeat(sel))}>
                    꾸미기
                  </button>
                </div>
                <small>
                  {seatLabel(sel)} · {personaOf(f.id)?.label}
                </small>
                <small className="o-spec">전문 분야 · {f.specialty}</small>
                <div className="o-tw">
                  <div className="bar">
                    <i style={{ width: `${Math.min(100, bond.next ? ((pts - bond.min) / (bond.next - bond.min)) * 100 : 100)}%` }} />
                  </div>
                  <small>
                    팀워크 <b>{pts}</b>
                    {bond.next ? ` · 다음 단계까지 ${bond.next - pts}` : ' · 최고 단계'}
                  </small>
                </div>
              </div>
            </div>

            <div className="o-bubble" onClick={tapBubble}>
              <span className="o-who">{line?.who === 'me' ? '나' : chars[line?.who ?? sel]?.name}</span>
              <p>{text.slice(0, shown)}</p>
              {bubble && !typing && bubble.i + 1 < bubble.lines.length && <Icon name="down" size={16} className="o-next" />}
              {pop && (
                <span key={pop.key} className="o-pop">
                  {pop.text}
                </span>
              )}
            </div>

            <div className="g-btns">
              <button className="ghost" onClick={talk}>
                이야기
              </button>
              <button className="ghost" aria-pressed={mode === 'gift'} onClick={() => setMode(mode === 'gift' ? 'main' : 'gift')}>
                선물
              </button>
            </div>

            {mode === 'gift' && <GiftPanel key={sel} progress={progress} seat={sel} friend={f} balance={balance} showLikes={bond.idx >= 1} onGive={give} />}

            {mode === 'main' && (
              <>
                <h3 className="o-h3">공동 기념품</h3>
                <ul className="g-rows">
                  {MEMENTOS.filter((m) => m.team).map((m) => (
                    <li key={m.id} className={`g-row o-prop ${earned.has(m.id) ? 'got' : ''}`}>
                      <span className="g-pic">
                        <ItemArt name={m.art} />
                      </span>
                      <span className="g-row-text">
                        <b>{m.name}</b>
                        <small>{m.how}</small>
                      </span>
                      <span className={`g-tag ${earned.has(m.id) ? 'ok' : ''}`}>{earned.has(m.id) ? '받음' : <PixelArt name="i_lock" className="pj-lock" title="아직 못 받음" />}</span>
                    </li>
                  ))}
                </ul>
                <p className="o-hint2">팀워크 단계: {BONDS.map((b) => `${b.name} ${b.min}`).join(' · ')}</p>
                <p className="o-hint2">
                  팀워크 올리기: 이야기 하루 1번 +{TALK_POINTS} · 프로젝트 완료 +{PROJECT_POINTS} · 선물 10{GOLD}당 +1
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
                <Price n={balance} className="o-have" />
                <button className="g-icon-btn" onClick={() => (setShop(null), setAsk(null), setBought(null))} aria-label="상점 닫기">
                  <Icon name="close" size={22} />
                </button>
              </div>
              <div className="g-tabs in">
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
                              <em className="g-tag ok">배치 중</em>
                            ) : own ? (
                              <em className="g-tag">{x.price === 0 ? '기본 · 보관 중' : '보관 중'}</em>
                            ) : (
                              <Price n={x.price} className={balance < x.price ? 'poor' : ''} />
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
                <p className="muted o-note">프로젝트 성과와 공동 목표로 받아요. 살 수는 없어요.</p>
                <ul className="o-pick">
                  {MEMENTOS.map((m) => {
                    const got = earned.has(m.id)
                    return (
                      <li key={m.id}>
                        <div className={`o-tile ${got ? '' : 'locked'}`}>
                          <ItemArt name={m.art} className="o-tile-art" />
                          <b>{got ? m.name : '???'}</b>
                          <small>
                            {m.team && '공동 · '}
                            {m.how}
                          </small>
                          {got && layout[m.id] && <em className="g-tag ok">전시 중</em>}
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
                      미리 놓아 보기
                    </button>
                    <button className="primary" disabled={balance < ask.price} onClick={buy}>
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
                  <small>보관함에 넣어 뒀어요.</small>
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
