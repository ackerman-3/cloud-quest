// 사무실 도트 그림 엔진: 둥근 상자·원통·타원체로 만든 입체를 2:1 아이소메트릭 도트로 찍는다.
// 색은 캐릭터(src/art)와 같은 방식이다: 밝은 면·기본·그늘·깊은 그늘 4단계 + 자줏빛이 도는 어두운 외곽선.
// 방 좌표 (x, y, z) → 그림 도트 (4x − 4y, 2x + 2y − 2z). 방 좌표 1칸이 예전 그림 1px, 새 그림 2도트다.
import { crc32, deflateSync } from 'node:zlib'
import { mix } from '../../src/art/raster'

export const K = 2
/** z 1칸은 화면에서 낮게 눌려 보이므로, 공이 동그랗게 보이도록 실제 높이로 바꾸는 값 */
const Q = Math.sqrt(1 / 6)

type V = [number, number, number]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const norm = (a: V): V => {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** 면에 그리는 무늬. 방 좌표와 면 방향을 받아 색을 돌려준다. flat이면 명암 없이 그대로 칠한다 */
export type Tex = (x: number, y: number, z: number, n: V) => string | { flat: string } | null | undefined

export interface Part {
  sdf: (p: V) => number
  /** 화면에서 걸리는지 빨리 거르는 공 */
  c: V
  r: number
  color: string
  tex?: Tex
  /** 같은 묶음끼리는 사이에 선을 긋지 않는다 */
  group: number
  flat?: boolean
}

const ramps = new Map<string, string[]>()
/** [반짝임, 밝은 면, 기본, 그늘, 깊은 그늘, 외곽선] */
export function ramp(c: string): string[] {
  let r = ramps.get(c)
  if (!r) {
    r = [mix(c, '#fff8ea', 0.5), mix(c, '#fff5ea', 0.2), c, mix(c, '#4a2440', 0.2), mix(c, '#33182f', 0.38), mix(c, '#200f21', 0.64)]
    ramps.set(c, r)
  }
  return r
}

const LIGHT = norm([0.25, 0.55, 0.8])
const VIEW = norm([1, 1, 2 * Q])

export class Scene {
  parts: Part[] = []
  private g = 0
  private open = false

  private add(p: Omit<Part, 'group'>) {
    if (!this.open) this.g++
    this.parts.push({ ...p, group: this.g })
    return this
  }
  /** 한 덩어리로 보이게 묶기(사이에 선 없음) */
  merge(draw: () => void) {
    this.g++
    this.open = true
    draw()
    this.open = false
    return this
  }

  /** 모서리가 둥근 상자. r은 둥글기, cut은 파낼 상자들 */
  box(x: number, y: number, z: number, a: number, b: number, h: number, color: string, o: { r?: number; tex?: Tex; cut?: [number, number, number, number, number, number][]; flat?: boolean } = {}) {
    const r = Math.min(o.r ?? 0.35, a / 2, b / 2, (h * Q) / 2)
    const c: V = [x + a / 2, y + b / 2, (z + h / 2) * Q]
    const e: V = [a / 2 - r, b / 2 - r, (h / 2) * Q - r]
    const cuts = (o.cut ?? []).map(([cx, cy, cz, ca, cb, ch]) => ({ c: [cx + ca / 2, cy + cb / 2, (cz + ch / 2) * Q] as V, e: [ca / 2, cb / 2, (ch / 2) * Q] as V }))
    return this.add({
      color, tex: o.tex, flat: o.flat, c, r: Math.hypot(a / 2, b / 2, (h / 2) * Q),
      sdf: (p) => {
        let d = boxD(p, c, e) - r
        for (const k of cuts) d = Math.max(d, -boxD(p, k.c, k.e))
        return d
      },
    })
  }

  /** 세운 원통(r2를 주면 위쪽 반지름, round는 모서리 둥글기) */
  cyl(x: number, y: number, z: number, r: number, h: number, color: string, o: { r2?: number; round?: number; wave?: [number, number]; tex?: Tex; flat?: boolean } = {}) {
    const H = (h * Q) / 2
    const c: V = [x, y, z * Q + H]
    const r2 = o.r2 ?? r
    const rd = Math.min(o.round ?? 0.2, H, r, r2)
    return this.add({
      color, tex: o.tex, flat: o.flat, c, r: Math.hypot(Math.max(r, r2) + (o.wave?.[1] ?? 0), H),
      sdf: (p) => {
        const q = sub(p, c)
        const t = Math.max(0, Math.min(1, (q[2] + H) / (2 * H)))
        const k = (r2 - r) / (2 * H)
        const w = o.wave ? o.wave[1] * Math.cos(o.wave[0] * Math.atan2(q[1], q[0])) : 0
        const dr = (Math.hypot(q[0], q[1]) - (r + (r2 - r) * t) - w) / Math.sqrt(1 + k * k) + rd
        const dz = Math.abs(q[2]) - H + rd
        return Math.min(Math.max(dr, dz), 0) + Math.hypot(Math.max(dr, 0), Math.max(dz, 0)) - rd
      },
    })
  }

  /** 타원체. rz도 x·y와 같은 길이 단위(공이면 셋 다 같게). dir을 주면 첫 번째 축을 그쪽으로 눕힌다 */
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, color = '#ffffff', o: { dir?: V; up?: V; tex?: Tex; flat?: boolean; cutZ?: number; bites?: [number, number, number][] } = {}) {
    const c: V = [x, y, z * Q]
    const R: V = [rx, ry, rz]
    const ax = o.dir ? norm(o.dir) : ([1, 0, 0] as V)
    const bx = o.dir ? norm(cross(o.up ?? [0, 0, 1], ax)) : ([0, 1, 0] as V)
    const cx = o.dir ? cross(ax, bx) : ([0, 0, 1] as V)
    const floor = o.cutZ === undefined ? -Infinity : o.cutZ * Q
    return this.add({
      color, tex: o.tex, flat: o.flat, c, r: Math.max(rx, ry, rz),
      sdf: (p) => {
        const q = sub(p, c)
        const l: V = [dot(q, ax), dot(q, bx), dot(q, cx)]
        const k0 = Math.hypot(l[0] / R[0], l[1] / R[1], l[2] / R[2])
        const k1 = Math.hypot(l[0] / R[0] ** 2, l[1] / R[1] ** 2, l[2] / R[2] ** 2)
        const d = k1 < 1e-9 ? -Math.min(...R) : (k0 * (k0 - 1)) / k1
        let e = Math.max(d, floor - p[2])
        for (const [bx0, by0, br] of o.bites ?? []) e = Math.max(e, br - Math.hypot(l[0] - bx0, l[1] - by0))
        return e
      },
    })
  }

  /** 두 점을 잇는 둥근 막대 */
  rod(a: V, b: V, r: number, color: string, o: { r2?: number; tex?: Tex; flat?: boolean } = {}) {
    const A: V = [a[0], a[1], a[2] * Q]
    const B: V = [b[0], b[1], b[2] * Q]
    const ab = sub(B, A)
    const L = dot(ab, ab)
    const r2 = o.r2 ?? r
    return this.add({
      color, tex: o.tex, flat: o.flat, c: [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], r: Math.sqrt(L) / 2 + Math.max(r, r2),
      sdf: (p) => {
        const q = sub(p, A)
        const t = Math.max(0, Math.min(1, dot(q, ab) / L))
        return Math.hypot(q[0] - ab[0] * t, q[1] - ab[1] * t, q[2] - ab[2] * t) - (r + (r2 - r) * t)
      },
    })
  }

  /**
   * 보는 사람 쪽을 향해 세운 얇은 판(별, 액자, 깃발). 점은 [오른쪽, 위] 좌표, 1 = 화면 약 5.7도트.
   * 무늬 함수도 같은 좌표를 받는다
   */
  plate(x: number, y: number, z: number, pts: [number, number][], thick: number, color: string, tex?: (u: number, v: number) => string | { flat: string } | null | undefined) {
    const o: V = [x, y, z * Q]
    const uv = (p: V): V => [(p[0] - o[0] - (p[1] - o[1])) / Math.SQRT2, p[2] - o[2], (p[0] - o[0] + p[1] - o[1]) / Math.SQRT2]
    return this.add({
      color, c: o, r: Math.max(...pts.map(([a, b]) => Math.hypot(a, b))) + thick,
      tex: tex && ((px, py, pz, n) => {
        if (n[0] + n[1] < 1) return null
        const [a, b] = uv([px, py, pz * Q])
        return tex(a, b)
      }),
      sdf: (p) => {
        const [a, b, d] = uv(p)
        const e = polyD(a, b, pts)
        const k = Math.abs(d) - thick / 2
        return Math.min(Math.max(e, k), 0) + Math.hypot(Math.max(e, 0), Math.max(k, 0))
      },
    })
  }

  /** 뿌리에서 끝으로 휘어 늘어지는 잎 한 장 */
  leaf(x: number, y: number, z: number, dx: number, dy: number, dz: number, w: number, color: string, o: { droop?: number; vein?: boolean } = {}) {
    const n = 3
    const droop = o.droop ?? 0
    const at = (t: number): V => [x + dx * t, y + dy * t, z + dz * t - droop * t * t]
    return this.merge(() => {
      for (let i = 0; i < n; i++) {
        const a = at(i / n)
        const b = at((i + 1) / n)
        const len = Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * Q)
        this.ball((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, len * 0.72, w * [0.7, 1, 0.62][i], 0.3, color, { dir: [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * Q] })
      }
    })
  }

  render(o: { shadow?: boolean; pad?: number; w?: number; h?: number; cx?: number; cy?: number; silhouette?: boolean } = {}): Sheet {
    const size = 420
    const W = o.w ?? size
    const H = o.h ?? size
    const cx = o.cx ?? W / 2
    const cy = o.cy ?? H / 2 + 100
    const hit = new Int32Array(W * H).fill(-1)
    const depth = new Float64Array(W * H).fill(-Infinity)
    const out = new Uint32Array(W * H)
    const tone = new Int8Array(W * H)
    const base: (string | null)[] = new Array(W * H).fill(null)
    const flat = new Uint8Array(W * H)
    // 화면 점 → 시선 시작점: x − y = u/4, z = 0 평면 위
    const start = (px: number, py: number): V => {
      const u = (px + 0.5 - cx) / 4
      const v = (py + 0.5 - cy) / 2
      return [(v + u) / 2, (v - u) / 2, 0]
    }
    const S = 5.657 // 실제 길이 1 = 화면 도트
    const boxes = this.parts.map((p) => {
      const sx = cx + 4 * (p.c[0] - p.c[1])
      const sy = cy + 2 * (p.c[0] + p.c[1]) - (2 * p.c[2]) / Q
      const e = p.r * S + 2
      return [sx - e, sx + e, sy - e, sy + e]
    })
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const near: Part[] = []
        const ids: number[] = []
        boxes.forEach((b, i) => {
          if (x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3]) {
            near.push(this.parts[i])
            ids.push(i)
          }
        })
        if (!near.length) continue
        const s = start(x, y)
        let t = -Infinity
        let far = Infinity
        for (const p of near) {
          const m = dot(sub(p.c, s), VIEW)
          t = Math.max(t, m + p.r + 0.5)
          far = Math.min(far, m - p.r - 0.5)
        }
        const at = (k: number): V => [s[0] + VIEW[0] * k, s[1] + VIEW[1] * k, s[2] + VIEW[2] * k]
        for (let step = 0; step < 260 && t > far; step++) {
          const p = at(t)
          let d = Infinity
          let who = -1
          for (let i = 0; i < near.length; i++) {
            const e = near[i].sdf(p)
            if (e < d) {
              d = e
              who = i
            }
          }
          if (d < 0.012) {
            const part = near[who]
            const E = 0.02
            const n = norm([
              part.sdf([p[0] + E, p[1], p[2]]) - part.sdf([p[0] - E, p[1], p[2]]),
              part.sdf([p[0], p[1] + E, p[2]]) - part.sdf([p[0], p[1] - E, p[2]]),
              part.sdf([p[0], p[1], p[2] + E]) - part.sdf([p[0], p[1], p[2] - E]),
            ])
            const i = y * W + x
            hit[i] = ids[who]
            depth[i] = t
            const tx = part.tex?.(p[0], p[1], p[2] / Q, n)
            base[i] = (typeof tx === 'object' && tx ? tx.flat : tx) || part.color
            flat[i] = part.flat || (typeof tx === 'object' && tx) ? 1 : 0
            const l = dot(n, LIGHT)
            tone[i] = l > 0.9 ? 0 : l > 0.7 ? 1 : l > 0.4 ? 2 : l > 0.08 ? 3 : 4
            break
          }
          t -= Math.max(0.008, d * 0.85)
        }
      }
    const group = (i: number) => (hit[i] < 0 ? -1 : this.parts[hit[i]].group)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x
        if (hit[i] < 0) continue
        const r = ramp(base[i]!)
        let c = flat[i] ? r[2] : r[tone[i]]
        // 외곽선: 바깥과 닿으면 짙은 선, 앞 물건 바로 뒤쪽이면 앞 물건 색의 선, 맞닿은 이음매는 옅은 그늘
        let edge = 0
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + dx
          const Y = y + dy
          const j = Y * W + X
          if (X < 0 || Y < 0 || X >= W || Y >= H || hit[j] < 0) {
            if (o.silhouette !== false) edge = 3
            continue
          }
          if (group(j) === group(i)) continue
          const gap = depth[j] - depth[i]
          if (gap > 0.7 && edge < 2) {
            edge = 2
            c = mix(ramp(base[j]!)[5], r[4], 0.25)
          } else if (gap >= 0 && edge < 1 && (gap > 0.02 || group(j) > group(i))) {
            edge = 1
            c = r[4]
          }
        }
        if (edge === 3) c = r[5]
        out[i] = toInt(c)
      }
    // 바닥에 닿는 그림자: 물건 둘레로 1칸쯤
    if (o.shadow !== false) {
      const sh = ((64 << 24) | (0x3a << 16) | (0x22 << 8) | 0x3c) >>> 0
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const i = y * W + x
          if (hit[i] >= 0) continue
          const p = start(x, y)
          if (this.parts.some((k) => Math.hypot(p[0] - k.c[0], p[1] - k.c[1], k.c[2]) < k.r + 1 && k.sdf(p) < 0.75)) out[i] = sh
        }
    }
    return { w: W, h: H, data: out, cx, cy }
  }
}

/** 다각형까지의 거리(안쪽은 음수) */
function polyD(x: number, y: number, v: [number, number][]) {
  let d = Infinity
  let s = 1
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const ex = v[j][0] - v[i][0]
    const ey = v[j][1] - v[i][1]
    const wx = x - v[i][0]
    const wy = y - v[i][1]
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)))
    d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
    const a = y >= v[i][1]
    const b = y < v[j][1]
    const c = ex * wy > ey * wx
    if ((a && b && c) || (!a && !b && !c)) s = -s
  }
  return s * Math.sqrt(d)
}

function boxD(p: V, c: V, e: V) {
  const x = Math.abs(p[0] - c[0]) - e[0]
  const y = Math.abs(p[1] - c[1]) - e[1]
  const z = Math.abs(p[2] - c[2]) - e[2]
  return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0)
}

/** 그림 한 장. cx, cy는 기준점(바닥 가운데)의 도트 위치 */
export interface Sheet {
  w: number
  h: number
  data: Uint32Array
  cx: number
  cy: number
}
export const toInt = (c: string) => {
  const n = parseInt(c.slice(1), 16)
  return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0
}

/** 빈 가장자리 잘라내기(2도트 단위로 맞춰 예전 좌표와 어긋나지 않게) */
export function crop(s: Sheet): Sheet {
  let [x0, x1, y0, y1] = [s.w, 0, s.h, 0]
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++)
      if (s.data[y * s.w + x]) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x + 1)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y + 1)
      }
  x0 -= x0 % 2
  y0 -= y0 % 2
  x1 += x1 % 2
  y1 += y1 % 2
  const w = x1 - x0
  const h = y1 - y0
  const data = new Uint32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = s.data[(y + y0) * s.w + x + x0]
  return { w, h, data, cx: s.cx - x0, cy: s.cy - y0 }
}

/** 반투명까지 생각해서 겹쳐 그리기(미리보기용) */
export function blit(to: Sheet, s: Sheet, x0: number, y0: number, flip = false) {
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) {
      const v = s.data[y * s.w + (flip ? s.w - 1 - x : x)]
      const X = Math.round(x0) + x
      const Y = Math.round(y0) + y
      if (!v || X < 0 || Y < 0 || X >= to.w || Y >= to.h) continue
      const i = Y * to.w + X
      const a = (v >>> 24) / 255
      const o = to.data[i]
      const ch = (k: number) => Math.round(((v >>> k) & 255) * a + ((o >>> k) & 255) * (1 - a))
      to.data[i] = ((255 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0
    }
}

/** 도트 하나를 scale×scale 칸으로 키운 PNG */
export function png(s: { w: number; h: number; data: Uint32Array }, scale = 1): Buffer {
  const W = s.w * scale
  const H = s.h * scale
  const raw = Buffer.alloc(H * (W * 4 + 1))
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) raw.writeUInt32LE(s.data[Math.floor(y / scale) * s.w + Math.floor(x / scale)], y * (W * 4 + 1) + 1 + x * 4)
  const chunk = (type: string, d: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), d])
    const len = Buffer.alloc(4)
    const crc = Buffer.alloc(4)
    len.writeUInt32BE(d.length)
    crc.writeUInt32BE(crc32(body) >>> 0)
    return Buffer.concat([len, body, crc])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(W)
  head.writeUInt32BE(H, 4)
  head[8] = 8
  head[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}
