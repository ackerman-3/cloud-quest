// 사무실 방 바깥 풍경(건물 가운데 층)을 도트로 그린다.
// 실행: npx tsx scripts/office-view.ts → src/assets/office-view/city.png(도시), frame.png(위층·아래층 유리 건물), cloud.png
// 폭 393칸이 방 그림의 폭과 같고, 방 그림의 맨 위가 y=0이다. 크기를 바꾸면 src/office-view.css의 % 값도 함께 바꾼다.
import { mkdirSync, writeFileSync } from 'node:fs'
import { deflateSync, crc32 } from 'node:zlib'
import { mix } from '../src/art/raster'

const W = 393
const ROOM_H = 257
/** 방 위와 아래로 더 그리는 칸 수 */
const UP = 320
const DN = 240
/** 도시는 창밖으로 보이는 높이만 그린다 */
const CITY_UP = 112
const CITY_H = 224

const OUT = 'src/assets/office-view'
mkdirSync(OUT, { recursive: true })

/** 색은 #rrggbb, 반투명은 #rrggbbaa */
class Dots {
  readonly d: (string | null)[]
  constructor(readonly w: number, readonly h: number, readonly oy = 0) {
    this.d = Array(w * h).fill(null)
  }
  at(x: number, y: number) {
    y += this.oy
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null
  }
  dot(x: number, y: number, c: string) {
    y += this.oy
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c
  }
  /** 빈칸이면 투명도를 남기고, 색이 있으면 섞는다 */
  glass(x: number, y: number, c: string, a: number) {
    const o = this.at(x, y)
    this.dot(x, y, o && o.length === 7 ? mix(o, c, a) : c + Math.round(a * 255).toString(16).padStart(2, '0'))
  }
  rect(x: number, y: number, w: number, h: number, c: string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c)
  }
  oval(cx: number, cy: number, a: number, b: number, c: string) {
    for (let y = Math.floor(cy - b); y <= cy + b; y++) for (let x = Math.floor(cx - a); x <= cx + a; x++) if (((x + 0.5 - cx) / a) ** 2 + ((y + 0.5 - cy) / b) ** 2 <= 1) this.dot(x, y, c)
  }
  /** 색을 번호로 적는 작은 PNG */
  save(name: string) {
    const pal = [...new Set(this.d)]
    const raw = Buffer.alloc((this.w + 1) * this.h)
    this.d.forEach((c, i) => (raw[Math.floor(i / this.w) * (this.w + 1) + 1 + (i % this.w)] = pal.indexOf(c)))
    const chunk = (type: string, body: Buffer) => {
      const head = Buffer.alloc(4)
      const tail = Buffer.alloc(4)
      const q = Buffer.concat([Buffer.from(type), body])
      head.writeUInt32BE(body.length)
      tail.writeUInt32BE(crc32(q))
      return Buffer.concat([head, q, tail])
    }
    const head = Buffer.alloc(13)
    head.writeUInt32BE(this.w, 0)
    head.writeUInt32BE(this.h, 4)
    head.set([8, 3, 0, 0, 0], 8)
    const rgb = pal.flatMap((c) => (c ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : [0, 0, 0]))
    const alpha = pal.map((c) => (!c ? 0 : c.length > 7 ? parseInt(c.slice(7), 16) : 255))
    const file = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.from(rgb)), chunk('tRNS', Buffer.from(alpha)), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
    writeFileSync(`${OUT}/${name}.png`, file)
    console.log(name, `${this.w}x${this.h}`, `${(file.length / 1024).toFixed(1)}KB`)
  }
}

/** 방 그림의 벽 윗선과 바닥 아랫선 */
const wallTop = (x: number) => Math.round(x <= 204 ? 101 - (x - 2) * 0.5 : (x - 204) * 0.503)
const floorEnd = (x: number) => Math.round(x <= 189 ? 160 + (x - 2) * 0.501 : 253.6 - (x - 189) * 0.498)

const WHITE = '#ffffff'
const LINE = '#4d74b8'
const SHADE = '#749ada'
const LAMP = '#fff0b8'

// ── 창밖 도시 ──
{
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))
  const g = new Dots(W, CITY_H, CITY_UP)
  for (let x = -4; x < W; ) {
    const w = int(15, 27)
    const t = -4 + Math.round(34 * (Math.abs(x + 9 - 200) / 200) ** 1.3) + int(-7, 6)
    g.rect(x, t, w, 170, '#b9d1f0')
    for (let j = t + 6; j < 120; j += 9) for (let i = x + 3; i < x + w - 3; i += 6) if (rnd() < 0.3) g.rect(i, j, 2, 3, '#cfe0f6')
    x += w
  }
  for (const [x, w, t] of [[-3, 25, -96], [34, 19, -34], [22, 16, 52], [58, 24, 40], [331, 20, 38], [352, 17, 60], [368, 28, -62]]) {
    g.rect(x, t, w, 190, '#9dbbe6')
    g.rect(x + w - 5, t, 5, 190, '#8aabdc')
    g.rect(x - 1, t, w + 2, 3, '#b3cbef')
    let lit = 0
    for (let j = t + 8; j < 150; j += 11) for (let i = x + 4; i < x + w - 7; i += 7) g.rect(i, j, 3, 4, lit < 2 && rnd() < 0.07 && ++lit ? LAMP : '#b9d0f2')
  }
  g.save('city')
}

// ── 우리 층을 감싼 유리 건물 ──
{
  const g = new Dots(W, UP + ROOM_H + DN, UP)
  /** 우리 층 유리 높이, 바닥판 두께, 한 층 높이 */
  const G = 30
  const S = 17
  const P = 96
  const slab = (v: number) => (v < 1 ? '#8fb0e2' : v < 4 ? '#e6effc' : v < 10 ? WHITE : v < 11 ? LINE : SHADE)
  for (let x = 0; x < W; x++) {
    const t = wallTop(x)
    const n = Math.abs(x - 204)
    for (let y = t - G; y < t + 3; y++) g.glass(x, y, WHITE, 0.13)
    for (let y = t - G - P; y < t - G - S; y++) g.glass(x, y, WHITE, 0.07)
    // 창살
    if (n > 9 && n % 51 < 2) {
      for (let y = t - G; y < t + 3; y++) g.dot(x, y, n % 51 ? '#c3d6f3' : WHITE)
      for (let y = t - G - P; y < t - G - S; y++) g.glass(x, y, WHITE, 0.42)
    }
    // 위층 바닥판: 멀어질수록 옅다
    for (const [k, a] of [[0, 1], [1, 0.8], [2, 0.4]]) {
      const y0 = t - G - S - k * P
      for (let v = 0; v < S; v++) {
        if (a === 1) g.dot(x, y0 + v, slab(v))
        else g.glass(x, y0 + v, v > 9 ? SHADE : WHITE, a)
      }
      if (k === 0) {
        for (let v = 0; v < 4; v++) g.glass(x, y0 + S + v, '#6f93cf', 0.34 - 0.08 * v)
        if (n % 51 > 21 && n % 51 < 31) {
          g.dot(x, y0 + 13, '#fff0c0')
          g.dot(x, y0 + 14, '#ffe9a8')
        }
      }
    }
  }
  // 층을 꿰는 기둥: 모서리와 양 끝
  for (const [x0, w] of [[200, 8], [0, 5], [388, 5]]) {
    for (let i = 0; i < w; i++) {
      const t = wallTop(x0 + i)
      for (let y = -UP; y < t + 3; y++) {
        const a = y > t - G - S - P ? 1 : y > t - G - S - 2 * P ? 0.7 : 0.35
        const c = i > w - 3 ? '#a9c3ec' : WHITE
        if (a === 1) g.dot(x0 + i, y, c)
        else g.glass(x0 + i, y, c, a)
      }
    }
  }
  // 아래층: 바닥판과 큰 유리
  for (let x = 0; x < W; x++) {
    const b = floorEnd(x)
    const left = x < 189
    const n = left ? 188 - x : x - 189
    const pane = Math.floor(n / 47)
    const m = n % 47
    for (let y = b - 6; y < ROOM_H + DN; y++) {
      const v = y - b
      let c = v < 10 ? WHITE : v < 11 ? LINE : SHADE
      if (v >= 14) {
        const q = (v - 14) % P
        const k = Math.floor((v - 14) / P)
        const u = (m + q * 0.6) % 62
        if (q >= P - 14) c = q < P - 4 ? WHITE : q < P - 3 ? LINE : SHADE
        else if (m < 3) c = m < 2 ? WHITE : '#b9cff0'
        else if (q < 4) c = '#7fa4dd'
        else if (q > P - 28) c = left ? '#dbe7f8' : '#cbdbf3'
        else if (q === P - 28) c = WHITE
        else if (k > 0 && (pane * 5 + k * 3 + (left ? 0 : 2)) % 7 === 0) c = q < 20 ? '#ffe3a0' : '#ffeec2'
        else if (u > 20 && u < 27) c = left ? '#b9d3f6' : '#acc9f3'
        else if (q < 26) c = left ? '#9dc0f0' : '#8fb4ea'
        else c = left ? '#aecbf4' : '#a0c0f0'
      }
      g.dot(x, y, c)
    }
  }
  g.rect(188, 253, 2, DN + 4, WHITE)
  g.save('frame')
}

// ── 구름 ──
{
  const g = new Dots(30, 13)
  g.oval(8, 9, 5, 4, WHITE)
  g.oval(14, 6, 6, 6, WHITE)
  g.oval(21, 8, 6, 5, WHITE)
  g.rect(5, 9, 20, 4, WHITE)
  for (let x = 3; x < 28; x++) for (let y = 9; y < 13; y++) if (g.at(x, y)) g.dot(x, y, y > 10 ? '#cfdff6' : '#eaf2fd')
  g.save('cloud')
}
