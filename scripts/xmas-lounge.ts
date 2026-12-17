// 홈 라운지 크리스마스 장식 만들기(사무실 가구와 같은 그림 방식)
// 실행: npx tsx scripts/xmas-lounge.ts → src/assets/xmas/{decor,lights-a,lights-b}.png
// 원본 라운지(assets/lounge.webp, 1000×498)와 같은 비율의 투명 그림이라 그대로 겹치면 자리가 맞는다.
// decor = 트리·선물·전구 줄·리스, lights-a/b = 번갈아 반짝이는 불빛
import { mkdirSync, writeFileSync } from 'node:fs'
import { crop, png, ramp, Scene, toInt, type Sheet, type Tex } from './office/engine'
import { C } from './office/furniture'

// 라운지 그림 1.5px = 도트 1개. 홈에서 캐릭터 도트와 굵기가 비슷해진다
const W = 667
const H = 332
const at = (px: number) => Math.round(px / 1.5)
const sheet = (): Sheet => ({ w: W, h: H, data: new Uint32Array(W * H), cx: 0, cy: 0 })
const decor = sheet()
const lights = [sheet(), sheet()]
const PINE = '#3f7d5c'
const BULBS = ['#ffd66b', '#f0776f', '#7fd0b0', '#8fb4f2', '#f5a6c0']

const dot = (s: Sheet, x: number, y: number, c: string, a = 1) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return
  s.data[y * W + x] = ((toInt(c) & 0xffffff) | (Math.round(a * 255) << 24)) >>> 0
}
/** 불빛 번짐: 가운데는 밝고 밖으로 갈수록 옅은 동그라미 */
const glow = (s: Sheet, x: number, y: number, c: string, r: number) => {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j)
      if (d > r + 0.3) continue
      const X = x + i
      const Y = y + j
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue
      const a = d < 1.2 ? 0.95 : 0.42 * (1 - d / (r + 1))
      if (s.data[Y * W + X] >>> 24 < a * 255) dot(s, X, Y, d < 1.2 ? '#fffbe6' : c, a)
    }
}
const star = (R: number, r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * (i % 2 ? r : R), Math.cos((i * Math.PI) / 5) * (i % 2 ? r : R)])

// ── 트리와 선물 ──
const tree = new Scene()
const tiers: [number, number, number, number][] = [
  [9, 8.6, 17, 4.4],
  [20, 7.4, 16, 3.5],
  [31, 6, 15, 2.6],
  [41, 4.6, 14, 1.6],
  [51, 3.1, 14, 0.3],
]
const radius = (z: number) => Math.max(0, ...tiers.map(([z0, r, h, r2]) => (z >= z0 && z <= z0 + h ? r + ((r2 - r) * (z - z0)) / h : 0)))
tree.cyl(0, 0, 0, 2.9, 5.6, C.coral, { r2: 3.5, round: 0.3, tex: (_x, _y, z) => (z > 4 ? C.paper : null) })
tree.cyl(0, 0, 5.4, 1, 5, C.woodD)
const needles: Tex = (x, y, z) => {
  const a = Math.atan2(y, x)
  for (const [z0, r] of tiers) if (z > z0 && z < z0 + 2.4 + 0.7 * Math.cos(a * 13) && Math.hypot(x, y) > r * 0.78) return '#6fa67e'
  return Math.sin(a * 17 + z * 1.4) > 0.82 ? '#356b50' : null
}
tiers.forEach(([z, r, h, r2], i) => tree.cyl(0, 0, z, r, h, PINE, { r2, wave: [13 - i, 0.32], round: 0.35, tex: needles }))
// 오너먼트
const balls = [C.coral, '#f3c655', C.paper, C.lav, C.coral, '#f3c655']
tiers.slice(0, 4).forEach(([z, r, h, r2], t) => {
  const n = 5 - Math.floor(t / 2)
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 4 + ((i + 0.5 * (t % 2)) / (n - 0.5) - 0.5) * 2.5
    const k = 0.17 + 0.14 * (i % 2)
    const R = r + (r2 - r) * k + 0.25
    tree.ball(Math.cos(a) * R, Math.sin(a) * R, z + h * k, 0.72, 0.72, 0.72, balls[(i * 2 + t) % 6])
  }
})
// 나선으로 감은 LED 전구
const led: [number, number, number][] = []
for (let k = 0; k < 150; k++) {
  const z = 11 + 51 * (k / 150) ** 0.86
  const a = k * 0.235
  const R = radius(z) + 0.2
  const [x, y] = [Math.cos(a) * R, Math.sin(a) * R]
  if (x + y < R * 0.25) continue
  led.push([x, y, z])
  tree.ball(x, y, z, 0.3, 0.3, 0.3, '#ffe59a', { flat: true })
}
tree.plate(0, 0, 67.5, star(2.5, 1.15), 0.8, '#ffd65c')
// 선물 상자: [x, y, 크기, 높이, 상자색, 리본색]
const gifts: [number, number, number, number, string, string][] = [
  [5.6, -4.4, 4.4, 5.6, C.sky, '#f3c655'],
  [-3.6, 6.2, 4, 5, C.coral, C.paper],
  [5.4, 2.6, 3.2, 3.6, '#f3c655', C.coral],
  [1.2, 7.6, 3, 3.4, C.mint, C.paper],
]
for (const [x, y, a, h, c, rib] of gifts) {
  const [mx, my] = [x + a / 2, y + a / 2]
  tree.box(x, y, 0, a, a, h, c, { r: 0.25, tex: (px, py, _z, n) => ((n[2] < 0.6 ? Math.abs(n[0] > n[1] ? py - my : px - mx) < 0.45 : Math.abs(px - mx) < 0.45 || Math.abs(py - my) < 0.45) ? rib : null) })
  tree.ball(mx + 0.45, my - 0.45, h + 0.8, 0.62, 0.42, 0.42, rib)
  tree.ball(mx - 0.45, my + 0.45, h + 0.8, 0.62, 0.42, 0.42, rib)
}
const art = crop(tree.render())
const [tx, ty] = [at(738), at(410)]
blit2(decor, art, tx - art.cx, ty - art.cy)
led.forEach(([x, y, z], i) => glow(lights[i % 2], Math.round(tx + 4 * (x - y)), Math.round(ty + 2 * (x + y) - 2 * z), '#ffdf85', 3))
glow(lights[0], tx, ty - 135, '#ffe9a0', 13)

// ── 창틀을 따라 늘어진 전구 줄 ──
const posts = [42, 80, 222, 403, 566, 733, 906].map(at)
const wire = '#3a3450'
let n = 0
for (let p = 0; p + 1 < posts.length; p++) {
  const [x0, x1] = [posts[p], posts[p + 1]]
  const sag = Math.min(17, (x1 - x0) * 0.15)
  const y = (x: number) => Math.round(at(50) + sag * (1 - ((2 * (x - x0)) / (x1 - x0) - 1) ** 2))
  for (let x = x0; x <= x1; x++) for (let j = Math.min(y(x), y(Math.max(x0, x - 1))); j <= Math.max(y(x), y(Math.max(x0, x - 1))); j++) dot(decor, x, j, wire)
  const count = Math.max(1, Math.round((x1 - x0) / 13) - 1)
  for (let i = 1; i <= count; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / (count + 1))
    bulb(x, y(x) + 1, BULBS[n % 5], n % 2)
    n++
  }
}
/** 끝이 뾰족한 전구 하나 */
function bulb(x: number, y: number, c: string, turn: number) {
  const r = ramp(c)
  const rows = ['.ss.', 'oMMo', 'oHMDo', 'oHMDo', 'oMDo', '.oo.']
  const pal: Record<string, string> = { s: wire, o: r[5], H: r[0], M: c, D: r[3] }
  rows.forEach((row, j) => [...row].forEach((k, i) => k !== '.' && dot(decor, x - 2 + i, y + j, pal[k])))
  glow(lights[turn], x, y + 3, c, 6)
}

// ── 리스(왼쪽 기둥) ──
const wreath = new Scene()
const ring = 3.1
for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2
  const [u, v] = [Math.cos(a) * ring, Math.sin(a) * ring]
  wreath.ball(u / Math.SQRT2, -u / Math.SQRT2, 10 + v / Math.sqrt(1 / 6) / 1.155, 0.95, 0.95, 0.95, i % 2 ? PINE : '#5a9670')
  if (i % 3 === 1) wreath.ball(u / Math.SQRT2 + 0.8, -u / Math.SQRT2 + 0.8, 10 + v / Math.sqrt(1 / 6) / 1.155 + 0.8, 0.42, 0.42, 0.42, i % 2 ? C.coral : '#f3c655')
}
for (const k of [-1, 1]) {
  wreath.ball(1.2 + 0.75 * k, 1.2 - 0.75 * k, 3.4, 1, 0.6, 0.6, C.coral, { dir: [k, -k, 0.4] })
  wreath.rod([1.2, 1.2, 3], [1.2 + 0.8 * k, 1.2 - 0.8 * k, 0], 0.32, C.coral)
}
wreath.ball(1.5, 1.5, 3.6, 0.45, 0.45, 0.45, '#f3c655')
const wr = crop(wreath.render({ shadow: false }))
blit2(decor, wr, at(21) - Math.round(wr.w / 2), at(150) - Math.round(wr.h / 2))

/** 투명한 그림 위에 겹치기(반투명 그림자는 그대로 남긴다) */
function blit2(to: Sheet, s: Sheet, x0: number, y0: number) {
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) {
      const v = s.data[y * s.w + x]
      const [X, Y] = [x0 + x, y0 + y]
      if (v && X >= 0 && Y >= 0 && X < W && Y < H) to.data[Y * W + X] = v
    }
}

mkdirSync('src/assets/xmas', { recursive: true })
writeFileSync('src/assets/xmas/decor.png', png(decor, 3))
// 불빛은 부드러운 번짐이라 크게 담지 않아도 된다
lights.forEach((s, i) => writeFileSync(`src/assets/xmas/lights-${'ab'[i]}.png`, png(s, 2)))
console.log('트리', art.w, art.h, '리스', wr.w, wr.h)
