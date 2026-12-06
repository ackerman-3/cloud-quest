import { useEffect, useMemo, useRef, useState } from 'react'
import roomBg from '../assets/office/room.png'
import { CHARS } from '../data/characters'
import { ART, ART_PAL } from '../data/officeArt'
import { deskmates, DESK_SEATS, FURNITURE, GROUPS, MEMENTOS, RELATION_PROP_NEED, furniture, memento, type Furniture } from '../data/office'
import { anchorOf, artBox, artMeta, artOf, canPlace, depthOf, DESK, findFree, isMate, kindOf, MATE_PREFIX, placeFromScreen, proj, type Layout, type Place } from '../data/officeLayout'
import { ROOM, SPRITES } from '../data/officeSprites'
import { SEATS, seatOf } from '../data/cast'
import { DEFAULT_TEAM } from '../data/team'
import { BONDS, FRIENDS, GOLD, ORIGINAL_TEAM, PRESENTS, SNACKS, TALK_POINTS, PROJECT_POINTS, bondOf, giftPoints, type Episode, type GiftItem } from '../data/rewards'
import { presentTaste } from '../data/presents'

/** 미리보기(아티팩트) 빌드에서만 켜짐: 선물 반응 대사를 모두 볼 수 있다 */
const PREVIEW_LINES = import.meta.env.VITE_PREVIEW_LINES === '1'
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
  teamOf,
  setTeam,
  TEAM_SIZE,
} from '../store'
import type { Line } from '../types'
import { Sprite } from './Sprite'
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
const itemName = (id: string) => (isMate(id) ? (CHARS[id.slice(5)]?.name ?? '') : (furniture(id)?.name ?? memento(id)?.name ?? id))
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
  const desk = artMeta('desk_fixed')
  out.push({
    key: 'desk_fixed',
    y: DESK.x + DESK.y + desk.front,
    node: (
      <div key="desk_fixed" className="o-item" style={footBox(DESK.x, DESK.y, desk)}>
        <ItemArt name="desk_fixed" className="o-art" />
      </div>
    ),
  })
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
  const seen = new Set(progress.seenEpisodes ?? [])
  const lay = layoutOf(progress)
  const layers = roomItems(lay)
  for (const d of deskmates(teamOf(progress))) {
    const m = { ...d, ...(lay[MATE_PREFIX + d.id] ?? {}) }
    const fr = FRIENDS.find((x) => x.id === m.id)!
    const newEp = fr.episodes.some((e) => teamwork(progress, m.id) >= e.need && !seen.has(e.id))
    layers.push({
      key: m.id,
      y: m.x + m.y,
      node: (
        <div key={m.id} className="o-mate mini" style={footBox(m.x, m.y, MATE_BOX)}>
          {newEp && <i className="mini-new">!</i>}
          <Sprite cfg={CHARS[m.id]} flip={m.flip} className="o-sprite" />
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
  initialFriend,
  onEpisode,
}: {
  progress: Progress
  setProgress: (p: Progress) => void
  initialFriend?: string
  onEpisode: (friendId: string, ep: Episode) => void
}) {
  const [sel, setSel] = useState<string | null>(initialFriend ?? null)
  const [mode, setMode] = useState<'main' | 'gift'>('main')
  const [snack, setSnack] = useState<GiftItem | null>(null)
  const [bubble, setBubble] = useState<Bubble>(null)
  const [shown, setShown] = useState(0)
  const [pop, setPop] = useState<Pop>(null)
  const [opened, setOpened] = useState<Episode | null>(null)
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
  const seen = new Set(progress.seenEpisodes ?? [])

  const [teamOpen, setTeamOpen] = useState(false)
  const say = (m: string) => setToast(m)
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(t)
  }, [toast])

  // ── 동료 패널 ──
  const f = sel ? FRIENDS.find((x) => x.id === sel)! : null
  const pts = sel ? teamwork(progress, sel) : 0
  const bond = bondOf(pts)
  const greetLine: Line | null = f ? { who: f.id, text: f.greet[bond.idx] } : null
  const line = bubble ? bubble.lines[bubble.i] : greetLine
  const text = line?.text ?? ''
  const typing = shown < text.length
  useEffect(() => setShown(0), [text, bubble?.i])
  useEffect(() => {
    if (!typing) return
    const t = window.setTimeout(() => setShown((s) => Math.min(text.length, s + 2)), 26)
    return () => clearTimeout(t)
  }, [shown, typing, text.length])

  const openFriend = (id: string) => {
    if (decor) return
    setSel(id)
    setMode('main')
    setSnack(null)
    setBubble(null)
    setPop(null)
    setOpened(null)
  }
  const closePanel = () => {
    setSel(null)
    setBubble(null)
    setPop(null)
    setOpened(null)
  }

  /** 팀워크가 오른 뒤 새로 열린 에피소드·기념품 알림 */
  const afterGain = (next: Progress, before: number) => {
    if (!f) return
    const after = teamwork(next, f.id)
    const ep = f.episodes.find((e) => before < e.need && after >= e.need)
    setOpened(ep ?? null)
    const was = earnedMementos(progress)
    const got = [...earnedMementos(next)].filter((m) => !was.has(m))
    if (got.length) say(`🎁 기념품을 받았어요: ${got.map((m) => memento(m)?.name).join(', ')}`)
  }

  const talk = () => {
    if (!f) return
    const t = f.talks[talkCount(progress, f.id) % f.talks.length]
    const before = pts
    const { next, gained } = logTalk(progress, f.id)
    setProgress(next)
    setBubble({ lines: t, i: 0 })
    setMode('main')
    setPop(gained ? { text: `팀워크 +${gained}`, key: Date.now() } : null)
    if (!gained) say('오늘 이야기하기 팀워크는 이미 받았어요. 대화는 계속 들을 수 있어요.')
    afterGain(next, before)
    toTop()
  }

  const share = () => {
    if (!f || !snack) return
    if (balance < snack.price) return
    const add = giftPoints(f, snack)
    const taste = presentTaste(f.id)
    const kind = snack.gift
      ? taste.likes.includes(snack.id) ? 'like' : 'normal'
      : f.likes.includes(snack.id) ? 'like' : f.dislikes.includes(snack.id) ? 'dislike' : 'normal'
    const reply = snack.gift
      ? (kind === 'like' && taste.special[snack.id]) || pickOne(taste.normal)
      : (kind === 'like' && f.special?.[snack.id]) || pickOne(f.react[kind])
    const before = pts
    const next = giveGift(progress, f.id, snack.id, snack.price, add)
    setProgress(next)
    setBubble({ lines: [{ who: f.id, text: reply }], i: 0 })
    setPop({ text: `팀워크 +${add}${kind === 'like' ? ' · 좋아하는 선물!' : ''}`, key: Date.now() })
    setSnack(null)
    setMode('main')
    afterGain(next, before)
    toTop()
  }

  const tapBubble = () => {
    if (typing) return setShown(text.length)
    if (bubble && bubble.i + 1 < bubble.lines.length) setBubble({ ...bubble, i: bubble.i + 1 })
  }

  // ── 꾸미기(자유 배치) ──
  const team = teamOf(progress)
  const layout = layoutOf(progress)
  /** 지금 팀 동료 위치(옮긴 적 없으면 기본 자리) */
  const mates: Layout = Object.fromEntries(
    team.map((id, i) => [MATE_PREFIX + id, layout[MATE_PREFIX + id] ?? { x: DESK_SEATS[i].x, y: DESK_SEATS[i].y, flip: DESK_SEATS[i].flip }]),
  )
  const things: Layout = Object.fromEntries(Object.entries(layout).filter(([k]) => !isMate(k)))
  /** 동료 + 미리 놓아 본 물건까지 더한 배치 */
  const base: Layout = { ...things, ...mates, ...(trial ? { [trial.id]: trial.place } : {}) }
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
  for (const id of team) {
    const key = MATE_PREFIX + id
    const m = shownLayout[key]
    const c = CHARS[id]
    const fr = FRIENDS.find((x) => x.id === id)!
    const newEp = fr.episodes.some((e) => teamwork(progress, id) >= e.need && !seen.has(e.id))
    const canTalk = !talkedToday(progress, id)
    const node = (
      <button
        key={id}
        data-id={key}
        className={`o-mate ${sel === id ? 'on' : ''} ${decor && pick === key ? 'picked' : ''} ${lifted === key ? 'lifted' : ''} ${decor && pick === key && dragBad ? 'bad' : ''}`}
        style={footBox(m.x!, m.y!, MATE_BOX)}
        onClick={() => openFriend(id)}
        aria-label={`${c.name}와 이야기하기`}
      >
        <span className="o-name">
          {c.name}
          {newEp ? <i className="o-badge new">!</i> : canTalk ? <i className="o-badge">…</i> : null}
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
              {pickKind === 'mate' ? <Sprite cfg={CHARS[pick.slice(5)]} className="o-pick-spr" /> : <ItemArt name={itemArt(pick)} className="o-tile-art" />}
            </span>
            <div>
              <b>
                {itemName(pick)}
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
            <div className={`o-btns ${pickKind === 'floor' || pickKind === 'rug' ? 'three' : ''}`}>
              {(pickKind === 'floor' || pickKind === 'rug' || pickKind === 'mate') && (
                <button className="ghost" onClick={() => flipItem(pick)}>
                  ↔ 돌리기
                </button>
              )}
              {pickKind !== 'mate' && (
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
          💰 {fmt(balance)}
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
                {k !== 'mate' && (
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
          <div className={`o-btns ${FRIENDS.length > TEAM_SIZE ? 'three' : ''}`}>
            {FRIENDS.length > TEAM_SIZE && (
              <button className="ghost" onClick={() => setTeamOpen(true)}>
                👥 팀 구성
              </button>
            )}
            <button className="ghost" onClick={() => startDecor()}>
              🛋️ 꾸미기
            </button>
            <button className="primary" onClick={() => setShop('furniture')}>
              🛒 아이템 상점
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
            🏆 기념품 {earned.size}/{MEMENTOS.length} · 프로젝트 성과와 팀워크로 받아요
          </button>
        </section>
      )}

      {decor && decorPanel}

      {teamOpen && (
        <TeamSheet
          progress={progress}
          onClose={() => setTeamOpen(false)}
          onSave={(ids) => {
            setProgress(setTeam(progress, ids))
            setTeamOpen(false)
            say('팀 구성을 바꿨어요')
          }}
        />
      )}

      {/* ── 동료 패널 ── */}
      {f && sel && (
        <>
          <div className="o-dim" onClick={closePanel} />
          <div className="o-sheet" ref={sheetRef} role="dialog" aria-label={`${CHARS[sel].name} 프로필`}>
            <button className="o-grip" onClick={closePanel} aria-label="닫기" />
            <div className="o-prof">
              <div className="o-portrait">
                <Sprite cfg={CHARS[sel]} talking={typing} className="o-portrait-spr" />
              </div>
              <div className="o-prof-text">
                <div className="o-prof-name">
                  <b>{CHARS[sel].name}</b>
                  <span className="o-stage">{bond.name}</span>
                </div>
                <small>{CHARS[sel].role}</small>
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

            <div className="o-bubble" onClick={tapBubble}>
              <span className="o-who">{line?.who === 'me' ? '나' : CHARS[line?.who ?? sel]?.name}</span>
              <p>{text.slice(0, shown)}</p>
              {bubble && !typing && bubble.i + 1 < bubble.lines.length && <i className="o-next">▼</i>}
              {pop && (
                <span key={pop.key} className="o-pop">
                  {pop.text}
                </span>
              )}
            </div>

            {opened && (
              <button className="o-ep-open" onClick={() => onEpisode(sel, opened)}>
                <span>🎬 동료 에피소드가 열렸어요</span>
                <b>「{opened.title}」 지금 보기 →</b>
              </button>
            )}

            <div className="o-acts two">
              <button className="o-act chat" onClick={talk}>
                <span className="o-act-ico">💬</span>
                <b>이야기</b>
              </button>
              <button
                className={`o-act gift ${mode === 'gift' ? 'on' : ''}`}
                onClick={() => {
                  setSnack(null)
                  setMode(mode === 'gift' ? 'main' : 'gift')
                }}
              >
                <span className="o-act-ico">🎁</span>
                <b>선물</b>
              </button>
            </div>

            {mode === 'gift' && (
              <>
                {[
                  { title: '🍪 간식', items: SNACKS, cls: 'o-snacks o-gifts' },
                  { title: '🎁 특별한 선물', items: PRESENTS, cls: 'o-snacks o-gifts' },
                ].map((sec) => (
                  <div key={sec.title} className="o-gift-sec">
                    <h4 className="o-gift-h">{sec.title}</h4>
                    <ul className={sec.cls}>
                      {sec.items.map((g) => {
                        const like = g.gift ? presentTaste(f.id).likes.includes(g.id) : f.likes.includes(g.id)
                        return (
                          <li key={g.id}>
                            <button className={`o-snack ${snack?.id === g.id ? 'on' : ''}`} onClick={() => setSnack(g)}>
                              {g.id === 'sports' ? (
                                <span className="o-strawberry-latte" aria-hidden="true" />
                              ) : (
                                <span className="o-snack-emoji">{g.emoji}</span>
                              )}
                              <b>{g.name}</b>
                              <small className={balance < g.price ? 'poor' : ''}>
                                {fmt(g.price)}
                                {GOLD}
                              </small>
                              {like && bond.idx >= 1 && <i className="o-like">좋아함</i>}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
                <button className="o-share sticky" disabled={!snack || balance < snack.price} onClick={share}>
                  {!snack
                    ? '줄 선물을 고르세요'
                    : balance < snack.price
                      ? `골드가 ${fmt(snack.price - balance)}${GOLD} 부족해요`
                      : `🎁 ${fmt(snack.price)}${GOLD}로 선물하기`}
                </button>
                {PREVIEW_LINES && (
                  <div className="o-preview-lines">
                    <h4 className="o-gift-h">🔓 미리보기 전용 · 반응 대사 전체 (누르면 말풍선으로 재생, 골드 안 씀)</h4>
                    <ul>
                      {[...SNACKS, ...PRESENTS].map((g) => {
                        const taste = presentTaste(f.id)
                        const like = g.gift ? taste.likes.includes(g.id) : f.likes.includes(g.id)
                        const dislike = !g.gift && f.dislikes.includes(g.id)
                        const sp = g.gift ? taste.special[g.id] : f.special?.[g.id]
                        const lines = like && sp ? [sp] : g.gift ? taste.normal : f.react[like ? 'like' : dislike ? 'dislike' : 'normal']
                        return (
                          <li key={g.id}>
                            <button
                              onClick={() => {
                                setBubble({ lines: lines.map((text) => ({ who: f.id, text })), i: 0 })
                                toTop()
                              }}
                            >
                              <b>
                                {g.emoji} {g.name} {like ? '❤️' : dislike ? '💧' : ''}
                                {like && sp ? ' · 전용 대사' : ''}
                              </b>
                              {lines.map((t) => (
                                <span key={t}>{t}</span>
                              ))}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
                <p className="o-hint2">
                  💡 {f.hint}
                  {presentTaste(f.id).hint && (
                    <>
                      <br />
                      💡 {presentTaste(f.id).hint}
                    </>
                  )}
                  <br />
                  팀워크는 가격에 맞춰 올라요(10G당 1). 좋아하는 간식은 +10, 좋아하는 선물은 +20 더 올라요.
                </p>
              </>
            )}

            {mode === 'main' && (
              <>
                <h3 className="o-h3">{f.episodes.length || MEMENTOS.some((m) => m.friend === sel) ? '관계 보상' : '팀워크 단계'}</h3>
                <ol className="o-track">
                  {BONDS.slice(1).map((b, i) => {
                    const ep = f.episodes[i]
                    const ok = pts >= b.min
                    const prop = b.min === RELATION_PROP_NEED ? MEMENTOS.find((m) => m.friend === sel && !m.episode) : undefined
                    return (
                      <li key={b.name} className={ok ? 'ok' : ''}>
                        <div className="o-track-head">
                          <span className="o-stage small">{b.name}</span>
                          <small>팀워크 {b.min}</small>
                        </div>
                        {ep && (
                          <button className={`o-ep ${seen.has(ep.id) ? 'done' : ''}`} disabled={!ok && !seen.has(ep.id)} onClick={() => onEpisode(sel, ep)}>
                            <span className="o-ep-main">
                              <b>🎬 {ok || seen.has(ep.id) ? ep.title : '동료 에피소드'}</b>
                              <small>
                                {ep.topic} · 보상: {ep.reward.kind} 「{ep.reward.name}」
                              </small>
                            </span>
                            <PixelArt name={ep.reward.art} className={`o-ep-art ${seen.has(ep.id) ? '' : 'dim'}`} />
                            <small className="o-ep-state">{seen.has(ep.id) ? '✓ 다시 보기' : ok ? 'NEW' : '🔒'}</small>
                          </button>
                        )}
                        {prop && (
                          <div className="o-prop">
                            <PixelArt name={prop.art} className="o-prop-art" />
                            <span>
                              사무실 소품 · {prop.name}
                              {!ok && ' 🔒'}
                            </span>
                          </div>
                        )}
                        {b.min === RELATION_PROP_NEED && ORIGINAL_TEAM.includes(sel) && (
                          <div className="o-prop">
                            <PixelArt name="team_photo" className="o-prop-art" />
                            <span>케이·변의주·니콜라스 모두 이 단계면 팀 사진 액자{earned.has('team_photo') ? '' : ' 🔒'}</span>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ol>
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
            <div className="o-shop-head">
              <h3>아이템 상점</h3>
              <span className="o-gold dark">
                {fmt(balance)}
                {GOLD}
              </span>
            </div>
            <div className="o-tabs">
              <button className={shop === 'furniture' ? 'on' : ''} onClick={() => setShop('furniture')}>
                가구·소품
              </button>
              <button className={shop === 'memento' ? 'on' : ''} onClick={() => setShop('memento')}>
                기념품 {earned.size}/{MEMENTOS.length}
              </button>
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
                <p className="muted small-note">기념품은 살 수 없어요. 프로젝트 성과와 동료 팀워크로 받고, 꾸미기에서 선반 위에 전시해요.</p>
                <ul className="o-pick">
                  {MEMENTOS.map((m) => {
                    const got = earned.has(m.id)
                    return (
                      <li key={m.id}>
                        <div className={`o-tile ${got ? '' : 'locked'}`}>
                          <PixelArt name={m.art} className="o-tile-art" />
                          <b>{got ? m.name : '???'}</b>
                          <small>{m.how}</small>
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
            <div className="row-end">
              <button className="ghost" onClick={() => (setShop(null), setAsk(null), setBought(null))}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

export function EpisodeHeader({ title, name, onBack }: { title: string; name: string; onBack: () => void }) {
  return (
    <header className="play-head">
      <button className="ghost small" onClick={onBack}>
        ← 사무실로
      </button>
      <div className="play-title">
        <small>{name} 동료 에피소드</small>
        <b>{title}</b>
      </div>
    </header>
  )
}

/** 팀 구성: 사무실·라운지에 함께 있을 동료 3명. 팀장·선배·동기 교체 인물은 프로젝트에도 나온다 */
function TeamSheet({ progress, onClose, onSave }: { progress: Progress; onClose: () => void; onSave: (ids: string[]) => void }) {
  const [pick, setPick] = useState<string[]>(() => teamOf(progress))
  const seen = new Set(progress.seenEpisodes ?? [])
  const seatLabel = (id: string) => SEATS.find((s) => s.id === seatOf(id))?.label
  const toggle = (id: string) =>
    setPick((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id)
      // 같은 자리(팀장·선배·동기) 사람이 이미 있으면 그 사람과 바꾼다
      const seat = seatOf(id)
      const same = seat ? cur.findIndex((x) => seatOf(x) === seat) : -1
      if (same >= 0) return cur.map((x, i) => (i === same ? id : x))
      return cur.length >= TEAM_SIZE ? cur : [...cur, id]
    })
  const cur = teamOf(progress)
  const unchanged = pick.length === cur.length && pick.every((x, i) => x === cur[i])
  return (
    <>
      <div className="o-dim" onClick={onClose} />
      <div className="o-sheet team-sheet" role="dialog" aria-label="팀 구성">
        <button className="o-grip" onClick={onClose} aria-label="닫기" />
        <div className="o-sheet-head">
          <b>
            팀 구성 {pick.length}/{TEAM_SIZE}
          </b>
          <small>사무실과 라운지에 함께 있을 동료 {TEAM_SIZE}명을 골라요. 팀장·선배·동기 자리는 한 명씩이고, 고른 사람이 프로젝트 대화에도 나와요.</small>
        </div>
        <ul className="team-list">
          {FRIENDS.map((fr) => {
            const c = CHARS[fr.id]
            const b = bondOf(teamwork(progress, fr.id))
            const eps = fr.episodes.filter((e) => seen.has(e.id)).length
            const order = pick.indexOf(fr.id)
            const seat = seatLabel(fr.id)
            return (
              <li key={fr.id}>
                <button className={`team-card ${order >= 0 ? 'on' : ''}`} onClick={() => toggle(fr.id)} aria-pressed={order >= 0}>
                  <span className="team-spr">
                    <Sprite cfg={c} talking={false} className="team-sprite" />
                  </span>
                  <span className="team-text">
                    <b>
                      {c.name}
                      {seat && <em className="team-seat-tag">{seat} 자리</em>}
                    </b>
                    <small>{c.role}</small>
                    <small className="team-meta">
                      {BONDS[b.idx].name}{fr.episodes.length > 0 && <> · 에피소드 {eps}/{fr.episodes.length}</>}
                    </small>
                  </span>
                  <i className="team-check">{order >= 0 ? order + 1 : ''}</i>
                </button>
              </li>
            )
          })}
        </ul>
        <small className="o-sub">팀에서 빠진 동료의 팀워크와 에피소드 기록은 그대로 남아요.</small>
        <div className="o-btns">
          <button className="ghost" onClick={() => onSave([...DEFAULT_TEAM])}>
            기본 멤버로 변경
          </button>
          <button className="primary" disabled={pick.length !== TEAM_SIZE || unchanged} onClick={() => onSave(pick)}>
            {pick.length === TEAM_SIZE ? '이 팀으로 하기' : `${TEAM_SIZE - pick.length}명 더 고르기`}
          </button>
        </div>
      </div>
    </>
  )
}
