// 사무실 자유 배치(2026-12): 물건마다 바닥 좌표·벽 위치·올려 둔 자리를 저장한다.
// 좌표계는 scripts/office-room.py와 같다: 바닥 위 점(x, y, z) → 그림 위 (OX + 2x − 2y, OY + x + y − z)
//  - x: 오른쪽 벽을 따라 앞으로, y: 왼쪽 벽을 따라 앞으로, z: 높이
//  - 왼쪽 벽은 x = 0 평면(벽 위 위치 u = y), 오른쪽 벽은 y = 0 평면(u = x)
import { ROOM, SPRITES } from './officeSprites'
import { ART } from './officeArt'
import { DEFAULT_PLACED, DESK_SEATS, FIXTURES, FURNITURE, MEMENTOS, type ItemKind } from './office'

export interface Place {
  /** 바닥 물건(floor·rug): 기준점 바닥 좌표 */
  x?: number
  y?: number
  /** 좌우 반전(바닥 물건만). 반전하면 가로·세로 방향이 바뀐다 */
  flip?: boolean
  /** 벽 물건: 어느 벽, 벽을 따라간 위치(가운데), 아래쪽 높이 */
  wall?: 'L' | 'R'
  u?: number
  z?: number
  /** 작은 물건: 올려 둔 가구 id('desk' = 고정 책상)와 그 위 자리 번호 */
  host?: string
  spot?: number
}
export type Layout = Record<string, Place>

const furn = (id: string) => FURNITURE.find((f) => f.id === id)
const memo = (id: string) => MEMENTOS.find((m) => m.id === id)
export const kindOf = (id: string): ItemKind | null => furn(id)?.kind ?? (memo(id) ? 'small' : null)
export const artOf = (id: string) => furn(id)?.art ?? memo(id)?.art ?? ''

/** 그림 크기·기준점(가구는 PNG 메타, 기념품은 픽셀 아트 크기에 바닥 가운데 기준) */
export const artMeta = (name: string) => {
  const m = SPRITES[name]
  if (m) return m
  const w = ART[name]?.[0].length ?? 16
  const h = ART[name]?.length ?? 16
  return { w, h, ax: w / 2, ay: h, front: 0 }
}

// ── 바닥 발자국(기준점 기준 [x0, x1, y0, y1]) ──
type Rect = [number, number, number, number]
const FOOT: [RegExp, Rect][] = [
  [/^desk_fixed$/, [-7, 13, -15, 15]],
  [/^shelf_/, [-12, 12, -4, 4]],
  [/^coffee_/, [-5, 5, -9, 9]],
  [/^rug_/, [-12, 12, -14, 14]],
  [/^whiteboard$/, [-2, 2, -11, 11]],
  [/^beanbag$/, [-6, 6, -6, 6]],
  [/^arcade$/, [-4, 4, -4, 4]],
]
export const footOf = (art: string): Rect => FOOT.find(([r]) => r.test(art))?.[1] ?? [-4, 4, -4, 4]
const MATE: Rect = [-3, 3, -3, 3]

/** 고정 책상 */
export const DESK = { id: 'desk', ...FIXTURES[0] }

/** 작은 물건을 올릴 수 있는 가구: 윗면 높이와 자리(기준점에서의 바닥 좌표 차이) */
const HOSTS: Record<string, { z: number; spots: [number, number][] }> = {
  desk: { z: 15, spots: [[-5, -11], [3, 2]] },
  shelf_basic: { z: 20, spots: [[-8, 0], [0, 0], [8, 0]] },
  shelf_wood: { z: 20, spots: [[-8, 0], [0, 0], [8, 0]] },
  shelf_glass: { z: 20, spots: [[-8, 0], [0, 0], [8, 0]] },
}
export const isHost = (id: string) => !!HOSTS[id]

const absRect = (r: Rect, x: number, y: number, flip?: boolean): Rect =>
  flip ? [x + r[2], x + r[3], y + r[0], y + r[1]] : [x + r[0], x + r[1], y + r[2], y + r[3]]
const overlap = (a: Rect, b: Rect) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3]

/** 바닥 물건이 차지하는 칸 */
export const floorRect = (id: string, p: Place): Rect => absRect(footOf(artOf(id)), p.x ?? 0, p.y ?? 0, p.flip)

/** 벽 물건이 차지하는 칸([u0, u1, z0, z1]) */
export const wallRect = (id: string, p: Place): Rect => {
  const m = artMeta(artOf(id))
  const half = m.w / 4
  return [(p.u ?? 0) - half, (p.u ?? 0) + half, p.z ?? 0, (p.z ?? 0) + m.h]
}
const WINDOW: Rect = ROOM.WIN as Rect
const wallLen = (w: 'L' | 'R') => (w === 'L' ? ROOM.RY : ROOM.RX)

export interface Spot {
  host: string
  spot: number
  x: number
  y: number
  z: number
}
/** 지금 배치에서 쓸 수 있는 모든 올림 자리 */
export function spotsOf(layout: Layout): Spot[] {
  const out: Spot[] = []
  const add = (host: string, art: string, x: number, y: number, flip?: boolean) => {
    const h = HOSTS[art]
    if (!h) return
    h.spots.forEach(([dx, dy], i) => out.push({ host, spot: i, x: x + (flip ? dy : dx), y: y + (flip ? dx : dy), z: h.z }))
  }
  add('desk', 'desk', DESK.x, DESK.y)
  for (const [id, p] of Object.entries(layout)) if (isHost(id) && p.x != null) add(id, id, p.x, p.y!, p.flip)
  return out
}

/** 놓을 수 있는 자리인지(ignore: 겹침 검사에서 뺄 물건, 보통 옮기는 물건 자신) */
export function canPlace(layout: Layout, id: string, p: Place, mates: { x: number; y: number }[]): boolean {
  const kind = kindOf(id)
  if (kind === 'floor' || kind === 'rug') {
    const r = floorRect(id, p)
    if (r[0] < 0 || r[2] < 0 || r[1] > ROOM.RX || r[3] > ROOM.RY) return false
    for (const [oid, op] of Object.entries(layout)) {
      if (oid === id || op.x == null) continue
      const ok = kindOf(oid)
      if (kind === 'rug' ? ok !== 'rug' : ok !== 'floor') continue
      if (overlap(r, floorRect(oid, op))) return false
    }
    if (kind === 'floor') {
      if (overlap(r, absRect(footOf('desk_fixed'), DESK.x, DESK.y))) return false
      for (const m of mates) if (overlap(r, absRect(MATE, m.x, m.y))) return false
    }
    return true
  }
  if (kind === 'wall') {
    if (!p.wall) return false
    const r = wallRect(id, p)
    if (r[0] < 1 || r[1] > wallLen(p.wall) - 1 || r[2] < 2 || r[3] > ROOM.RH - 1) return false
    if (p.wall === 'L' && overlap(r, WINDOW)) return false
    for (const [oid, op] of Object.entries(layout)) {
      if (oid === id || op.wall !== p.wall) continue
      if (overlap(r, wallRect(oid, op))) return false
    }
    return true
  }
  if (kind === 'small') {
    if (!p.host || p.spot == null) return false
    if (!spotsOf(layout).some((s) => s.host === p.host && s.spot === p.spot)) return false
    return !Object.entries(layout).some(([oid, op]) => oid !== id && op.host === p.host && op.spot === p.spot)
  }
  return false
}

/** 그림 위 기준점 위치(px) */
export const proj = (x: number, y: number, z = 0) => ({ sx: ROOM.OX + 2 * x - 2 * y, sy: ROOM.OY + x + y - z })
export function anchorOf(layout: Layout, p: Place) {
  if (p.wall) return p.wall === 'L' ? proj(0, p.u!, p.z!) : proj(p.u!, 0, p.z!)
  if (p.host) {
    const s = spotsOf(layout).find((q) => q.host === p.host && q.spot === p.spot)
    return s ? proj(s.x, s.y, s.z) : proj(0, 0)
  }
  return proj(p.x ?? 0, p.y ?? 0)
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const snap = (v: number, step: number) => Math.round(v / step) * step

/** 끌고 있는 기준점(그림 위 px) → 새 위치. 방 밖으로는 나가지 않게 붙잡는다 */
export function placeFromScreen(layout: Layout, id: string, cur: Place, sx: number, sy: number): Place {
  const kind = kindOf(id)
  if (kind === 'floor' || kind === 'rug') {
    const a = (sx - ROOM.OX) / 2
    const b = sy - ROOM.OY
    const r = absRect(footOf(artOf(id)), 0, 0, cur.flip)
    const x = clamp(snap((a + b) / 2, 2), -r[0], ROOM.RX - r[1])
    const y = clamp(snap((b - a) / 2, 2), -r[2], ROOM.RY - r[3])
    return { x, y, flip: cur.flip }
  }
  if (kind === 'wall') {
    const wall: 'L' | 'R' = sx < ROOM.OX ? 'L' : 'R'
    const m = artMeta(artOf(id))
    const u0 = wall === 'L' ? (ROOM.OX - sx) / 2 : (sx - ROOM.OX) / 2
    const u = clamp(Math.round(u0), Math.ceil(m.w / 4) + 1, Math.floor(wallLen(wall) - m.w / 4) - 1)
    const z = clamp(Math.round(ROOM.OY + u - sy), 2, ROOM.RH - 1 - m.h)
    return { wall, u, z }
  }
  // 작은 물건: 가장 가까운 빈 자리
  let best: Spot | null = null
  let bd = Infinity
  for (const s of spotsOf(layout)) {
    if (Object.entries(layout).some(([oid, op]) => oid !== id && op.host === s.host && op.spot === s.spot)) continue
    const q = proj(s.x, s.y, s.z)
    const d = Math.hypot(q.sx - sx, q.sy - sy)
    if (d < bd) {
      bd = d
      best = s
    }
  }
  return best ? { host: best.host, spot: best.spot } : cur
}

/** 화살표 버튼으로 조금 옮기기. dir: 화면에서 본 방향 */
export function nudge(layout: Layout, id: string, p: Place, dir: 'ul' | 'ur' | 'dl' | 'dr' | 'l' | 'r' | 'u' | 'd'): Place {
  const kind = kindOf(id)
  if (kind === 'floor' || kind === 'rug') {
    const d = { ul: [-2, 0], dr: [2, 0], ur: [0, -2], dl: [0, 2], u: [-2, -2], d: [2, 2], l: [-2, 2], r: [2, -2] }[dir]
    const a = proj(p.x! + d[0], p.y! + d[1])
    return placeFromScreen(layout, id, p, a.sx, a.sy)
  }
  if (kind === 'wall') {
    const along = p.wall === 'L' ? { l: 1, r: -1 } : { l: -1, r: 1 }
    const du = dir === 'l' || dir === 'ul' || dir === 'dl' ? along.l : dir === 'r' || dir === 'ur' || dir === 'dr' ? along.r : 0
    const dz = dir === 'u' ? 2 : dir === 'd' ? -2 : 0
    const m = artMeta(artOf(id))
    return {
      wall: p.wall,
      u: clamp(p.u! + du * 2, Math.ceil(m.w / 4) + 1, Math.floor(wallLen(p.wall!) - m.w / 4) - 1),
      z: clamp(p.z! + dz, 2, ROOM.RH - 1 - m.h),
    }
  }
  // 작은 물건: 빈 자리 중 화면 왼쪽/오른쪽으로 다음 자리
  const here = anchorOf(layout, p)
  const free = spotsOf(layout).filter((s) => !Object.entries(layout).some(([oid, op]) => oid !== id && op.host === s.host && op.spot === s.spot))
  const right = dir === 'r' || dir === 'ur' || dir === 'dr' || dir === 'd'
  const cand = free
    .map((s) => ({ s, q: proj(s.x, s.y, s.z) }))
    .filter(({ q }) => (right ? q.sx > here.sx + 0.5 : q.sx < here.sx - 0.5))
    .sort((a, b) => Math.abs(a.q.sx - here.sx) - Math.abs(b.q.sx - here.sx))[0]
  return cand ? { host: cand.s.host, spot: cand.s.spot } : p
}

/** 새로 꺼낸 물건을 놓을 빈 자리 찾기(방 앞쪽 가운데부터) */
export function findFree(layout: Layout, id: string, mates: { x: number; y: number }[]): Place | null {
  const kind = kindOf(id)
  if (kind === 'floor' || kind === 'rug') {
    const cx = ROOM.RX * 0.62
    const cy = ROOM.RY * 0.62
    const cands: Place[] = []
    for (let x = 0; x <= ROOM.RX; x += 2) for (let y = 0; y <= ROOM.RY; y += 2) cands.push({ x, y })
    cands.sort((a, b) => Math.hypot(a.x! - cx, a.y! - cy) - Math.hypot(b.x! - cx, b.y! - cy))
    return cands.find((p) => canPlace(layout, id, p, mates)) ?? null
  }
  if (kind === 'wall') {
    for (const z of [30, 26, 34, 22, 38, 18, 42, 14, 10, 6])
      for (const wall of ['R', 'L'] as const)
        for (let u = 6; u < wallLen(wall); u += 2) {
          const p = { wall, u, z }
          if (canPlace(layout, id, p, mates)) return p
        }
    return null
  }
  if (kind === 'small') {
    const s = spotsOf(layout).find((q) => canPlace(layout, id, { host: q.host, spot: q.spot }, mates))
    return s ? { host: s.host, spot: s.spot } : null
  }
  return null
}

/** 겹침 순서 값(작을수록 먼저 = 뒤에 그림) */
export function depthOf(layout: Layout, id: string, p: Place): number {
  const kind = kindOf(id)
  if (kind === 'wall') return -1e7 + (p.wall === 'L' ? p.u! : p.u! + 1000)
  if (kind === 'rug') return -1e6 + (p.x ?? 0) + (p.y ?? 0)
  if (kind === 'small') {
    const host = p.host === 'desk' ? { x: DESK.x, y: DESK.y, art: 'desk_fixed' } : { ...layout[p.host!], art: artOf(p.host!) }
    return (host.x ?? 0) + (host.y ?? 0) + artMeta(host.art).front + 0.5 + (p.spot ?? 0) * 0.01
  }
  return (p.x ?? 0) + (p.y ?? 0) + artMeta(artOf(id)).front
}

/** 물건 위치에 맞춘 그림 상자(그림 px). 반전이면 기준점을 반대쪽으로 */
export function artBox(layout: Layout, id: string, p: Place) {
  const art = artOf(id)
  const m = artMeta(art)
  const a = anchorOf(layout, p)
  const ax = p.flip ? m.w - m.ax : m.ax
  return { left: a.sx - ax, top: a.sy - m.ay, w: m.w, h: m.h, art }
}

// ── 예전 고정 자리 배치 → 자유 배치 ──
const LEGACY_POS: Record<string, { x: number; y: number }> = {
  rug: { x: 34, y: 46 },
  shelf: { x: 48, y: 5 },
  plant: { x: 5, y: 70 },
  coffee: { x: 22, y: 10 },
  corner: { x: 6, y: 11 },
}
export const deskSeats = () => DESK_SEATS
export function layoutFromLegacy(placed: Record<string, string | null>): Layout {
  const out: Layout = {}
  const all = { ...DEFAULT_PLACED, ...placed }
  for (const [slot, pos] of Object.entries(LEGACY_POS)) {
    const id = all[slot]
    if (id) out[id] = { ...pos }
  }
  if (all.desk) out[all.desk] = { host: 'desk', spot: 0 }
  const shelf = all.shelf
  ;(['show1', 'show2', 'show3'] as const).forEach((s, i) => {
    const id = all[s]
    if (id && shelf) out[id] = { host: shelf, spot: i }
  })
  out.board_basic = { wall: 'R', u: 15, z: 34 }
  return out
}
