// 도트 그림판: SVG처럼 생긴 선(M L C Q Z)을 격자 위에 또렷한 도트로 칠한다. 브라우저 없이도 같은 결과가 나온다.
type Pt = [number, number]

const rgb = new Map<string, number>()
const toInt = (c: string) => {
  let v = rgb.get(c)
  if (v === undefined) {
    const n = parseInt(c.slice(1), 16)
    // ImageData 순서(빨·초·파·불투명)를 리틀 엔디언 숫자 하나로
    v = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0
    rgb.set(c, v)
  }
  return v
}

/** 두 색 섞기(t=0이면 a, 1이면 b) */
export function mix(a: string, b: string, t: number): string {
  const x = parseInt(a.slice(1), 16)
  const y = parseInt(b.slice(1), 16)
  const one = (s: number) => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * t)
  return '#' + ((one(16) << 16) | (one(8) << 8) | one(0)).toString(16).padStart(6, '0')
}

function flatten(d: string): { pts: Pt[]; closed: boolean }[] {
  const out: { pts: Pt[]; closed: boolean }[] = []
  const tk = d.match(/[MLCQZ]|-?\d*\.?\d+/g) ?? []
  let cur: Pt[] = []
  let i = 0
  let cmd = ''
  const n = () => Number(tk[i++])
  while (i < tk.length) {
    if (/[MLCQZ]/.test(tk[i])) cmd = tk[i++]
    if (cmd === 'Z') {
      if (out.length) out[out.length - 1].closed = true
      continue
    }
    if (cmd === 'M') {
      cur = [[n(), n()]]
      out.push({ pts: cur, closed: false })
      cmd = 'L'
      continue
    }
    const [x0, y0] = cur[cur.length - 1]
    if (cmd === 'L') cur.push([n(), n()])
    else if (cmd === 'Q') {
      const [a, b, x, y] = [n(), n(), n(), n()]
      for (let k = 1; k <= 10; k++) {
        const t = k / 10
        const u = 1 - t
        cur.push([u * u * x0 + 2 * u * t * a + t * t * x, u * u * y0 + 2 * u * t * b + t * t * y])
      }
    } else {
      const [a, b, e, f, x, y] = [n(), n(), n(), n(), n(), n()]
      for (let k = 1; k <= 12; k++) {
        const t = k / 12
        const u = 1 - t
        cur.push([
          u * u * u * x0 + 3 * u * u * t * a + 3 * u * t * t * e + t * t * t * x,
          u * u * u * y0 + 3 * u * u * t * b + 3 * u * t * t * f + t * t * t * y,
        ])
      }
    }
  }
  return out
}

export class Raster {
  readonly w: number
  readonly h: number
  readonly data: Uint32Array
  private mask: Uint8Array | null = null
  private dx = 0
  private dy = 0
  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.data = new Uint32Array(w * h)
  }

  private put(x: number, y: number, v: number, a = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = y * this.w + x
    if (this.mask && !this.mask[i]) return
    if (a >= 1) {
      this.data[i] = v
      return
    }
    const o = this.data[i]
    const oa = (o >>> 24) / 255
    const ra = a + oa * (1 - a)
    const ch = (s: number) => Math.round((((v >>> s) & 255) * a + ((o >>> s) & 255) * oa * (1 - a)) / ra)
    this.data[i] = ((Math.round(ra * 255) << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0
  }

  private area(d: string, hit: (x: number, y: number) => void) {
    const subs = flatten(d)
    const edges: [number, number, number, number, number][] = []
    let y0 = Infinity
    let y1 = -Infinity
    for (const { pts } of subs)
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i]
        const [bx, by] = pts[(i + 1) % pts.length]
        if (ay === by) continue
        edges.push(ay < by ? [ax + this.dx, ay + this.dy, bx + this.dx, by + this.dy, 1] : [bx + this.dx, by + this.dy, ax + this.dx, ay + this.dy, -1])
        y0 = Math.min(y0, ay + this.dy, by + this.dy)
        y1 = Math.max(y1, ay + this.dy, by + this.dy)
      }
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) {
      const c = y + 0.5
      const xs: [number, number][] = []
      for (const [ax, ay, bx, by, dir] of edges) if (c >= ay && c < by) xs.push([ax + ((c - ay) / (by - ay)) * (bx - ax), dir])
      xs.sort((a, b) => a[0] - b[0])
      let wind = 0
      for (let k = 0; k < xs.length - 1; k++) {
        wind += xs[k][1]
        if (wind) for (let x = Math.max(0, Math.ceil(xs[k][0] - 0.5)); x + 0.5 < xs[k + 1][0] && x < this.w; x++) hit(x, y)
      }
    }
  }

  /** 안을 칠하고, 테두리 색을 주면 테두리도 그린다 */
  fill(d: string, color: string, edge?: string, w = 1, alpha = 1) {
    const v = toInt(color)
    this.area(d, (x, y) => this.put(x, y, v, alpha))
    if (edge) this.line(d, edge, w)
  }

  line(d: string, color: string, w = 1) {
    const v = toInt(color)
    const r = Math.max(w / 2, 0.5)
    for (const { pts, closed } of flatten(d)) {
      const last = closed ? pts.length : pts.length - 1
      for (let i = 0; i < last; i++) {
        const ax = pts[i][0] + this.dx
        const ay = pts[i][1] + this.dy
        const [p, q] = pts[(i + 1) % pts.length]
        const bx = p + this.dx - ax
        const by = q + this.dy - ay
        const len = bx * bx + by * by
        for (let y = Math.floor(Math.min(ay, ay + by) - r); y <= Math.max(ay, ay + by) + r; y++)
          for (let x = Math.floor(Math.min(ax, ax + bx) - r); x <= Math.max(ax, ax + bx) + r; x++) {
            const cx = x + 0.5 - ax
            const cy = y + 0.5 - ay
            const t = len ? Math.max(0, Math.min(1, (cx * bx + cy * by) / len)) : 0
            if ((cx - t * bx) ** 2 + (cy - t * by) ** 2 <= r * r) this.put(x, y, v)
          }
      }
    }
  }

  rect(x: number, y: number, color: string, w = 1, h = 1) {
    const v = toInt(color)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(Math.round(x + this.dx) + i, Math.round(y + this.dy) + j, v)
  }

  /** 글자 지도로 찍기. '.'처럼 표에 없는 글자는 비워 둔다 */
  map(x0: number, y0: number, rows: string[], colors: Record<string, string>, flip = false) {
    rows.forEach((r, y) =>
      [...r].forEach((c, x) => {
        if (colors[c]) this.rect(flip ? x0 + r.length - 1 - x : x0 + x, y0 + y, colors[c])
      }),
    )
  }

  /** 이 모양 안에만 그리기 */
  clip(d: string, draw: () => void) {
    const prev = this.mask
    const m = new Uint8Array(this.w * this.h)
    this.area(d, (x, y) => {
      const i = y * this.w + x
      if (!prev || prev[i]) m[i] = 1
    })
    this.mask = m
    draw()
    this.mask = prev
  }

  shift(dx: number, dy: number, draw: () => void) {
    this.dx += dx
    this.dy += dy
    draw()
    this.dx -= dx
    this.dy -= dy
  }
}
