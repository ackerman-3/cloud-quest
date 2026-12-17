// 가구·소품·기념품 모양. 좌표는 방 좌표(바닥 중심이 0,0,0)이고, 바닥 크기는 officeLayout.ts의 FOOT 안에 둔다.
// x+ 면이 화면 오른쪽 면, y+ 면이 화면 왼쪽 면이다.
import { type Scene, type Tex } from './engine'
import { mix } from '../../src/art/raster'

export const C = {
  wood: '#c98f62', woodL: '#dcb083', woodD: '#70483c', cream: '#f1e4d3', navy: '#525d8a', navyD: '#3f4a75', mint: '#6fbfa8', mintL: '#c4e3d6',
  coral: '#d9746a', yellow: '#f0c766', lav: '#a697cf', metal: '#a9a6b5', leaf: '#6f9a62', leafL: '#8fb57a', leafD: '#4f7a52', pot: '#c47a5a',
  paper: '#fffaf0', white: '#efe9e6', dark: '#4a4459', sky: '#8fb0d8', pink: '#eba6a8', glow: '#ffe7ac', screen: '#bcd6ee', glass: '#cfe0ea',
}
const LINE = (c: string) => mix(c, '#200f21', 0.34)

type Mark = [number, number, number, number, string | { flat: string }]
/** 면마다 네모 무늬 찍기. R: x+ 면 [y0, y1, z0, z1, 색], L: y+ 면 [x0, x1, z0, z1, 색], T: 윗면 [x0, x1, y0, y1, 색]. 뒤에 적은 것이 위에 */
const marks = (o: { R?: Mark[]; L?: Mark[]; T?: Mark[] }): Tex => {
  const at = (m: Mark[] | undefined, a: number, b: number) => m?.filter((k) => a >= k[0] && a < k[1] && b >= k[2] && b < k[3]).pop()?.[4]
  return (x, y, z, n) => (n[0] > 0.8 ? at(o.R, y, z) : n[1] > 0.8 ? at(o.L, x, z) : n[2] > 0.8 ? at(o.T, x, y) : null)
}
/** 문·서랍 한 칸: 테두리 선과 손잡이 */
const panel = (a0: number, a1: number, z0: number, z1: number, c: string, knob?: [number, number, string]): Mark[] => [
  [a0, a1, z0, z1, LINE(c)],
  [a0 + 0.4, a1 - 0.4, z0 + 0.6, z1 - 0.6, c],
  ...(knob ? [[knob[0], knob[0] + 0.75, knob[1], knob[1] + 1.4, knob[2]] as Mark] : []),
]
const GRAIN = [[-4, -9, 5], [-1, 3, 8], [2.5, -6, 6], [4.5, 5, 6]]
const grain: Tex = (x, y, _z, n) => (n[2] > 0.8 && GRAIN.some(([gx, gy, l]) => Math.abs(x - gx) < 0.13 && y > gy && y < gy + l) ? mix(C.wood, '#70483c', 0.22) : null)
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) % 10000) / 10000

type Draw = (s: Scene) => void

// ── 책상 ──
const desk: Draw = (s) => {
  s.box(-6, -14, 0, 11, 1.8, 13, C.cream)
  s.box(-6, 12.2, 0, 11, 1.8, 13, C.cream)
  s.box(-6, -13, 4, 0.8, 26, 9, C.cream)
  s.box(-5.5, 5.5, 1.5, 10.5, 6.7, 11.5, C.cream, { tex: marks({ R: [...panel(5.9, 11.8, 7.6, 12.4, C.cream, [8.4, 9.4, C.yellow]), ...panel(5.9, 11.8, 2.2, 7.2, C.cream, [8.4, 4.2, C.yellow])] }) })
  s.box(-7, -15, 13, 14, 30, 2, C.wood, { r: 0.4, tex: grain })
  s.box(-5.4, -3.6, 15, 3, 5, 0.8, C.white)
  s.box(-5, -1.9, 15, 0.9, 1.6, 5, C.metal)
  s.box(-5.2, -7.6, 18.5, 1.3, 13, 12.5, C.white, {
    r: 0.45,
    tex: marks({ R: [
      [-7, 4.8, 20.2, 29.8, { flat: '#54638f' }], [-7, 4.8, 28.4, 29.8, { flat: C.sky }],
      [-5.9, -3.7, 23.4, 26.6, { flat: C.yellow }], [-3.7, -2.2, 24.7, 25.3, { flat: C.paper }], [-2.2, 0, 23.4, 26.6, { flat: C.mint }], [0, 1.5, 24.7, 25.3, { flat: C.paper }], [1.5, 3.7, 23.4, 26.6, { flat: C.pink }],
    ] }),
  })
  s.box(0.6, -7, 15, 2.6, 6, 0.7, C.white, { r: 0.2, tex: (x, y, _z, n) => (n[2] > 0.8 && (Math.abs(x - 1.5) < 0.12 || Math.abs(x - 2.3) < 0.12 || Math.abs((((y % 1.2) + 1.2) % 1.2) - 0.6) < 0.1) ? mix(C.white, '#200f21', 0.2) : null) })
  s.cyl(3.6, -10.5, 15, 1, 3.6, C.coral)
  s.box(-3.5, 8, 15, 4, 5, 1.6, C.navy, { r: 0.15 })
  s.box(-3.1, 8.4, 16.6, 3.8, 4.4, 1.4, C.mint, { r: 0.15 })
  // 의자
  for (const [a, b] of [[12.3, 0], [9.5, 2.4], [8, -1.6]]) s.ball(a, b, 1.4, 0.6, 0.6, 0.6, C.dark)
  s.cyl(10, 0, 1.2, 2.2, 1, C.dark)
  s.cyl(10, 0, 2, 0.5, 4, C.metal)
  s.box(7.2, -3.8, 6, 5.4, 7.6, 2.6, C.navy, { r: 0.7 })
  s.box(11.7, -3.6, 9.5, 1.2, 7.2, 10, C.navy, { r: 0.58 })
}

// ── 식물 ──
const pot = (s: Scene, r: number, h: number, c: string, tex?: Tex) => {
  s.cyl(0, 0, 0, r * 0.78, h, c, { r2: r, tex, round: 0.35 })
  s.cyl(0, 0, h - 0.4, r * 1.06, 1.3, c, { tex, round: 0.25 })
  s.cyl(0, 0, h + 0.5, r * 0.82, 0.6, '#6b4a42')
}
const cactus: Draw = (s) => {
  pot(s, 2.2, 5, C.pot)
  const spikes: Tex = (x, y, z) => {
    const k = Math.atan2(y, x) * 2.6
    return Math.abs(k - Math.round(k)) < 0.14 ? ((z * 0.8) % 2 < 0.8 ? C.paper : C.leafD) : null
  }
  s.rod([0, 0, 6], [0, 0, 18], 1.75, C.leaf, { tex: spikes })
  s.rod([0.6, -1, 10], [1.6, -3.1, 11], 0.75, C.leaf)
  s.rod([1.6, -3.1, 11], [1.6, -3.1, 15.5], 0.8, C.leafL)
  s.rod([-0.4, 1.2, 8.5], [0.4, 3.1, 9.5], 0.75, C.leaf)
  s.rod([0.4, 3.1, 9.5], [0.4, 3.1, 13.5], 0.8, C.leafL)
  s.ball(0.3, 0.3, 22.6, 1.05, 1.05, 0.7, C.pink)
  s.ball(0.5, 0.5, 23.8, 0.4, 0.4, 0.4, C.yellow)
}
const plantBasic: Draw = (s) => {
  s.cyl(0, 0, 0, 2.7, 0.9, C.white)
  pot(s, 2.4, 6, C.white)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.5
    const k = 1.5 + (i % 3) * 0.9
    s.leaf(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 6.5, Math.cos(a) * k * 1.35, Math.sin(a) * k * 1.35, 13 - (i % 3) * 3.4, 1.25, [C.leaf, C.leafL, C.leafD][i % 3], { droop: 1.5 })
  }
}
const basket: Tex = (x, y, z) => {
  const a = Math.round(Math.atan2(y, x) * 4.6)
  const row = Math.floor(z / 1.5)
  return (a + row) % 2 ? '#a3744a' : '#c99a63'
}
const monstera: Draw = (s) => {
  pot(s, 3, 7, '#c99a63', basket)
  const leaves: [number, number, number, number, string][] = [
    [-3.4, 1.2, 24, 2.5, C.leafD], [0.6, -3.4, 25, 2.5, C.leaf], [-0.8, -0.8, 34, 2.7, C.leafL], [3.4, 0.4, 19, 2.4, C.leafL], [0.2, 3.6, 18, 2.5, C.leaf],
  ]
  for (const [x, y, z, r, c] of leaves) {
    s.rod([x * 0.12, y * 0.12, 7], [x * 0.75, y * 0.75, z - 1], 0.26, C.leafD)
    const vein = mix(c, '#fff5ea', 0.35)
    const d: [number, number, number] = [x * 0.5 + 0.35, y * 0.5 + 0.35, -1.1]
    const len = Math.hypot(...d)
    s.ball(x, y, z, r * 1.15, r, 0.4, c, {
      dir: d, up: [0.75 + x * 0.12, 0.75 + y * 0.12, 0.75],
      // 잎 가장자리에서 안쪽으로 파인 홈
      bites: [-1, 1].flatMap((k) => [[0.62, 0.8], [0, 0.95], [-0.6, 0.85]].flatMap(([u, v]) => [1, 0.85, 0.7, 0.55].map((q, i): [number, number, number] => [r * (u - 0.12 * i), r * v * q * k * 1.1, 0.3 - i * 0.02]))).concat([[-r * 1.2, 0, 0.5]]),
      tex: (px, py, pz) => {
        const q = [px - x, py - y, (pz - z) * 0.408]
        const al = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / len
        return Math.sqrt(Math.max(0, q[0] ** 2 + q[1] ** 2 + q[2] ** 2 - al * al)) < 0.45 ? vein : null
      },
    })
  }
}
const olive: Draw = (s) => {
  pot(s, 2.5, 6.5, C.pot)
  s.rod([0, 0, 6], [0.3, -0.3, 20], 0.5, C.wood, { r2: 0.36 })
  s.rod([0.2, -0.2, 16], [1.7, 1.2, 23], 0.3, C.wood)
  s.rod([0.3, -0.3, 18], [-1.4, 0.6, 27], 0.3, C.wood)
  s.rod([0.3, -0.3, 19], [0.6, -2, 26], 0.3, C.wood)
  const r = rng(11)
  const cols = ['#a3b09a', '#c5ccb8', '#8a9b85']
  for (const [x, y, z, n] of [[1.8, 1.2, 24, 15], [-1.2, 1, 29, 15], [0.6, -2.2, 28, 15], [0, -0.4, 35, 13]])
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28
      const k = 0.5 + r() * 1.7
      const e = (r() - 0.45) * 3
      s.ball(x + Math.cos(a) * k, y + Math.sin(a) * k, z + e * 2.2, 1.15, 0.5, 0.36, cols[i % 3], { dir: [Math.cos(a), Math.sin(a), 0.4 + r() * 0.8], up: [0.6, 0.6, 0.5] })
    }
}
const palm: Draw = (s) => {
  pot(s, 2.5, 7, C.navy)
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.35
    const big = i % 2 ? 1 : 0.8
    const at = (t: number): [number, number, number] => [Math.cos(a) * 5.4 * t * big, Math.sin(a) * 5.4 * t * big, 8 + 33 * t * (i % 2 ? 0.85 : 1.1) - 17 * t * t]
    const col = [C.leaf, C.leafL, C.leafD][i % 3]
    s.merge(() => {
      for (let k = 0; k < 4; k++) s.rod(at(k / 4), at((k + 1) / 4), 0.22, C.leafD)
      for (let k = 2; k <= 8; k++) {
        const p = at(k / 8)
        const l = 1.5 - Math.abs(k - 5) * 0.16
        for (const side of [-1, 1]) {
          const d: [number, number, number] = [Math.cos(a) * 0.8 - Math.sin(a) * side, Math.sin(a) * 0.8 + Math.cos(a) * side, -0.35]
          s.ball(p[0] + d[0] * l * 0.6, p[1] + d[1] * l * 0.6, p[2] + d[2] * l * 1.5, l, 0.42, 0.24, col, { dir: d })
        }
      }
    })
  }
}
const star = (R: number, r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * (i % 2 ? r : R), Math.cos((i * Math.PI) / 5) * (i % 2 ? r : R)])
const disc = (r: number): [number, number][] => Array.from({ length: 20 }, (_, i) => [Math.cos((i * Math.PI) / 10) * r, Math.sin((i * Math.PI) / 10) * r])
const xmas: Draw = (s) => {
  s.cyl(0, 0, 0, 2.6, 6, C.coral, { r2: 3, tex: (_x, _y, z) => (z > 2.4 && z < 3.8 ? C.yellow : null) })
  s.cyl(0, 0, 6, 0.9, 5, C.woodD)
  const g = '#4f8560'
  const tiers: [number, number, number, number][] = [[9, 6.6, 20, 2.2], [24, 5.3, 17, 1.6], [37, 3.9, 17, 0.35]]
  const frost: Tex = (x, y, z) => (tiers.some(([z0, r]) => z > z0 && z < z0 + 2.6 && Math.hypot(x, y) > r * 0.8) ? '#83ad7f' : null)
  for (const [z, r, h, r2] of tiers) s.cyl(0, 0, z, r, h, g, { r2, wave: [11, 0.3], round: 0.3, tex: frost })
  const cols = [C.yellow, C.coral, C.lav, C.paper]
  tiers.forEach(([z, r, h, r2], t) => {
    const n = [6, 5, 3][t]
    for (let i = 0; i < n; i++) {
      const a = -0.55 + ((i + 0.5 * (t % 2)) / (n - 1)) * 2.6
      const k = 0.2 + 0.36 * (i % 2)
      const R = r + (r2 - r) * k + 0.15
      s.ball(Math.cos(a) * R, Math.sin(a) * R, z + h * k, 0.66, 0.66, 0.66, cols[(i + t) % 4])
    }
  })
  s.plate(0, 0, 57, star(1.9, 0.85), 0.7, C.yellow)
  s.box(4.4, -0.6, 0, 4.6, 4.6, 6, C.sky, { r: 0.3, tex: marks({ R: [[1.2, 2.3, 0, 7, C.yellow]], L: [[6.1, 7.2, 0, 7, C.yellow]], T: [[6.1, 7.2, -1, 5, C.yellow], [4, 9, 1.2, 2.3, C.yellow]] }) })
  s.ball(6.1, 1.7, 7, 0.9, 0.6, 0.6, C.yellow)
  s.ball(7.3, 1.7, 7, 0.9, 0.6, 0.6, C.yellow)
  s.box(-0.6, 5, 0, 4, 4, 4.6, C.coral, { r: 0.3, tex: marks({ R: [[6.5, 7.5, 0, 6, C.paper]], L: [[0.9, 1.9, 0, 6, C.paper]], T: [[0.9, 1.9, 4, 10, C.paper], [-1, 4, 6.5, 7.5, C.paper]] }) })
}

// ── 커피 코너 ──
const cabinet = (s: Scene) => {
  for (const [x, y] of [[-4.6, -8.6], [3.4, -8.6], [3.4, 7.4], [-4.6, 7.4]]) s.box(x, y, 0, 1.2, 1.2, 2.5, C.wood, { r: 0.1 })
  s.box(-4.8, -8.8, 2, 9.6, 17.6, 10.8, C.cream, { tex: marks({ R: [...panel(-8.2, -0.2, 3, 12, C.cream, [-1.7, 7, C.yellow]), ...panel(0.2, 8.2, 3, 12, C.cream, [1, 7, C.yellow])], L: panel(-4, 4, 3, 12, C.cream) }) })
  s.box(-5, -9, 12.5, 10, 18, 1.5, C.wood, { r: 0.3, tex: grain })
}
const cup = (s: Scene, x: number, y: number, z: number, c = C.paper, r = 0.95) => {
  s.cyl(x, y, z, r * 0.8, 3, c, { r2: r, tex: (px, py, _pz, n) => (n[2] > 0.8 && Math.hypot(px - x, py - y) < r * 0.7 ? '#8a5a48' : null) })
}
const water: Draw = (s) => {
  cabinet(s)
  s.box(-3, -5, 14, 6, 6, 11, C.white, { r: 0.6, tex: marks({ R: [[-4.2, 0.2, 16, 22, LINE(C.white)], [-3.8, -0.2, 16.6, 21.4, '#cfc5c6'], [-3.4, -2.5, 19.5, 21.4, C.coral], [-1.5, -0.6, 19.5, 21.4, C.sky]] }) })
  s.cyl(0, -2, 25, 2.2, 8.5, '#a9cfe8', { round: 0.7, tex: (_x, _y, z) => (z < 30.5 && z > 29.9 ? C.paper : z < 30 ? '#8fbfe0' : null) })
  s.cyl(0, -2, 24.6, 1.3, 1, C.sky)
  for (let i = 0; i < 3; i++) s.cyl(1, 5, 14 + i * 1.3, 1, 2.4, C.paper, { r2: 1.15 })
}
const capsule: Draw = (s) => {
  cabinet(s)
  s.box(-3.4, -7, 14, 7, 6, 1.4, C.dark, { r: 0.3 })
  s.box(-3.4, -6.6, 15, 3.6, 5.2, 9, C.coral, { r: 0.8 })
  s.box(-3.4, -6.6, 21.5, 6.6, 5.2, 5, C.coral, { r: 0.95, tex: marks({ R: [[-4.8, -3.2, 23.4, 25, C.paper]] }) })
  cup(s, 1.9, -4, 15.4)
  s.cyl(0, 4, 14, 2, 8, C.glass, { round: 0.4, tex: (x, y, z) => (z < 20 && z > 14.6 ? [C.yellow, C.mint, C.lav, C.coral][Math.abs(Math.floor(z / 1.6) * 3 + Math.round(Math.atan2(y - 4, x) * 2.2)) % 4] : null) })
  s.cyl(0, 4, 22, 2.1, 1.1, C.wood)
}
const tea: Draw = (s) => {
  cabinet(s)
  s.box(-3.8, -7.8, 14, 7.6, 7.4, 0.8, C.woodL, { r: 0.2 })
  s.rod([0.6, -2.6, 17.5], [1.4, -0.8, 21.5], 0.42, C.mint)
  s.rod([-0.6, -6.5, 22], [-1, -7.7, 19.5], 0.36, C.mint)
  s.rod([-1, -7.7, 19.5], [-0.6, -6.5, 17], 0.36, C.mint)
  s.ball(-0.2, -4.4, 19, 2.4, 2.4, 1.85, C.mint, { tex: (_x, _y, z) => (z > 18.3 && z < 19.2 ? C.mintL : null) })
  s.cyl(-0.2, -4.4, 22.4, 1.2, 1, C.mintL)
  s.ball(-0.2, -4.4, 24.4, 0.45, 0.45, 0.45, C.yellow)
  cup(s, 2.9, -2, 14.8, C.paper, 0.85)
  cup(s, 2.6, 1.6, 14, C.paper, 0.95)
  s.cyl(-0.6, 5.2, 14, 2.5, 0.9, C.paper)
  for (const [x, y, z] of [[-1.5, 4.5, 15.2], [0.4, 4.6, 15.2], [-0.8, 6.3, 15.2], [-0.5, 5.1, 16.4]]) s.cyl(x, y, z, 0.95, 1.1, '#d9a566', { tex: (px, py, _z, n) => (n[2] > 0.8 && Math.abs(Math.sin(px * 5) * Math.cos(py * 5)) > 0.75 ? '#8a5a48' : null) })
}
const espresso: Draw = (s) => {
  cabinet(s)
  s.box(-3.8, -8, 14, 7.4, 9.6, 11, C.metal, { r: 0.5, cut: [[1.2, -7, 15.6, 5, 7.6, 5.2]], tex: marks({ R: [[-6.4, -5, 22, 24, C.paper], [-3.6, -2.8, 22.4, 23.6, C.coral], [-2, -1.2, 22.4, 23.6, C.mint]] }) })
  s.box(-4, -8.2, 24.6, 7.8, 10, 1.5, C.navyD, { r: 0.35 })
  s.rod([2, -4.6, 20], [4.4, -4.6, 19.4], 0.4, C.woodD)
  cup(s, 2.4, -2.2, 15.6, C.paper, 0.8)
  for (let i = 0; i < 3; i++) cup(s, -1.6 + (i % 2) * 2.6, -6.4 + i * 2.8, 26, [C.paper, C.mintL, C.paper][i], 0.85)
  s.box(-2, 3.6, 14, 4, 4, 8.5, C.dark, { r: 0.4, tex: marks({ R: [[5, 6.2, 18, 19.4, C.yellow]] }) })
  s.cyl(0, 5.6, 22, 1.1, 6, C.glass, { r2: 1.9, tex: (x, y, z) => (z < 26.6 ? (Math.sin(x * 9 + z * 4) * Math.sin(y * 9) > 0 ? '#8a5a48' : C.woodD) : null) })
  s.cyl(0, 5.6, 28, 1.9, 0.8, C.dark)
}

// ── 수납·전시 ──
const BOOKS = [C.navy, C.mint, C.coral, C.yellow, C.lav, C.cream, C.sky, '#8d6a84', C.leaf]
/** 책 한 줄. side가 R이면 x+ 쪽으로, L이면 y+ 쪽으로 책등이 보인다 */
const books = (s: Scene, side: 'R' | 'L', from: number, to: number, z: number, max: number, depth0: number, depth1: number, seed: number) => {
  const r = rng(seed)
  let a = from
  let i = seed
  while (a < to - 0.9) {
    const w = 0.95 + r() * 0.7
    const h = max * (0.68 + r() * 0.3)
    const c = BOOKS[i++ % BOOKS.length]
    const band = mix(c, '#fff5ea', 0.55)
    const tex: Tex = (_x, _y, pz, n) => ((side === 'R' ? n[0] : n[1]) > 0.7 && pz > z + h * 0.66 && pz < z + h * 0.8 ? band : null)
    if (side === 'R') s.box(depth0, a, z, depth1 - depth0, Math.min(w, to - a), h, c, { r: 0.1, tex })
    else s.box(a, depth0, z, Math.min(w, to - a), depth1 - depth0, h, c, { r: 0.1, tex })
    a += w + 0.08
  }
}
const shelfBasic: Draw = (s) => {
  for (const [x, y] of [[-11.4, -3.4], [10, -3.4], [10, 2.2], [-11.4, 2.2]]) s.box(x, y, 0, 1.3, 1.3, 2.5, C.wood, { r: 0.1 })
  s.box(-11.8, -3.8, 2, 23.6, 7.6, 17, C.white, { r: 0.4, tex: marks({ L: [...panel(-11, -0.2, 3.2, 18, C.white), ...panel(0.2, 11, 3.2, 18, C.white), ...panel(-9.6, -2.8, 5.4, 15.8, C.white, [-1.8, 10, C.yellow]), ...panel(2.8, 9.6, 5.4, 15.8, C.white, [1, 10, C.yellow])], R: panel(-3, 3, 3.2, 18, C.white) }) })
  s.box(-12, -4, 18.6, 24, 8, 1.4, C.wood, { r: 0.3 })
}
const shelfWood: Draw = (s) => {
  s.box(-12, -4, 0, 24, 8, 20, C.wood, { r: 0.35, cut: [[-11, -2.5, 1.8, 22, 8, 7.6], [-11, -2.5, 10.8, 22, 8, 7.6]], tex: (_x, y, _z, n) => (y < 3.4 && y > -3 && n[1] > 0.8 ? C.woodD : null) })
  books(s, 'L', -10.8, -2, 1.8, 7, -1, 3, 3)
  s.box(0, -1, 1.8, 4.6, 4, 5, C.cream, { r: 0.2, tex: marks({ L: [[1.4, 3.2, 3.6, 5, C.woodD]] }) })
  books(s, 'L', 5.6, 10.8, 1.8, 7, -1, 3, 7)
  books(s, 'L', -10.8, -6, 10.8, 7, -1, 3, 12)
  s.cyl(-3.6, 1, 10.8, 1.1, 3, C.paper, { r2: 1.4 })
  s.ball(-3.6, 1, 15.2, 1.4, 1.4, 1.1, C.leaf)
  books(s, 'L', -0.8, 10.8, 10.8, 7, -1, 3, 16)
}
const shelfGlass: Draw = (s) => {
  const inner: Tex = (x, y, z, n) => {
    if (y > 3.4 || y < -0.2 || z > 17.6 || Math.abs(x) > 11) return null
    if (n[1] < 0.8) return n[2] > 0.8 ? C.mintL : null
    const k = (((x * 1.4 - z) % 15) + 15) % 15
    return { flat: k < 1 || (k > 2 && k < 2.6) ? C.paper : C.glass }
  }
  s.box(-12, -4, 0, 24, 8, 20, C.navy, { r: 0.4, cut: [[-10.8, 0, 2.4, 10.2, 8, 15], [0.6, 0, 2.4, 10.2, 8, 15]], tex: inner })
  s.cyl(-5.6, 1.9, 2.4, 1.2, 1.4, C.woodD)
  s.cyl(-5.6, 1.9, 3.8, 0.35, 2.4, C.yellow)
  s.cyl(-5.6, 1.9, 6, 0.6, 4.4, C.yellow, { r2: 1.4 })
  s.cyl(5.6, 1.9, 2.4, 1.2, 4.4, C.mint, { round: 0.6 })
  s.cyl(5.6, 1.9, 6.6, 0.5, 2, C.mint)
  s.box(-0.5, 3.4, 9, 1, 0.9, 2.4, C.yellow, { r: 0.1 })
}
const bookcase: Draw = (s) => {
  const rows = [9.5, 17.6, 25.7]
  const drawers = marks({ R: [...panel(-9, -0.2, 1.4, 8.4, C.wood, [-5, 4.4, C.yellow]), ...panel(0.2, 9, 1.4, 8.4, C.wood, [4.2, 4.4, C.yellow])] })
  s.box(-3, -10, 0, 6, 20, 34, C.wood, { r: 0.35, cut: rows.map((z) => [-1.6, -9, z, 8, 18, 7]), tex: (x, y, z, n) => (x < 2.4 && x > -2 && n[0] > 0.8 ? C.woodD : drawers(x, y, z, n)) })
  books(s, 'R', -8.8, 2.4, rows[0], 6.6, -1, 2.2, 5)
  s.box(-1, 3.6, rows[0], 3.1, 4.6, 4.4, C.cream, { r: 0.2, tex: marks({ R: [[5, 6.8, 11.4, 12.8, C.woodD]] }) })
  s.cyl(0.8, -7, rows[1], 1, 2.6, C.paper, { r2: 1.25 })
  s.ball(0.8, -7, rows[1] + 4.4, 1.3, 1.3, 1, C.leafL)
  books(s, 'R', -5, 8.8, rows[1], 6.6, -1, 2.2, 10)
  books(s, 'R', -8.8, 0.6, rows[2], 6.6, -1, 2.2, 17)
  books(s, 'R', 4.4, 8.8, rows[2], 6.6, -1, 2.2, 21)
  s.ball(0.8, 2.6, rows[2] + 2.8, 1.1, 1.1, 1.1, C.sky, { tex: (x, y, z) => (Math.sin(x * 3 + z) * Math.cos(y * 3) > 0.25 ? C.leafL : null) })
}

// ── 가전·조명 ──
const floorLamp: Draw = (s) => {
  s.cyl(0, 0, 0, 2.5, 1.2, C.woodD, { round: 0.4 })
  s.rod([0, 0, 1], [0, 0, 28], 0.4, C.wood)
  s.cyl(0, 0, 25, 3.4, 11, C.cream, { r2: 2.2, wave: [18, 0.07], round: 0.25, tex: (_x, _y, z, n) => (n[2] > 0.8 ? C.glow : z < 26.6 ? C.yellow : z < 29.5 ? C.glow : null) })
}
const fridge: Draw = (s) => {
  for (const y of [-3.2, 2]) s.box(2, y, 0, 1.2, 1.2, 1.6, C.dark, { r: 0.1 })
  const front = marks({ R: [[-2.4, -0.6, 13, 15.6, C.yellow], [0, 1.2, 13.6, 15, C.pink], [-2, 0.4, 4.6, 7.8, C.paper], [-1.6, -0.2, 6.2, 6.8, C.sky], [-1.6, 0, 5.2, 5.8, C.sky]] })
  s.box(-4, -4, 1, 8, 8, 17, C.cream, { r: 0.9, tex: (x, y, z, n) => (n[0] + n[1] > 0.6 && z > 11.2 && z < 11.9 ? LINE(C.cream) : front(x, y, z, n)) })
  s.rod([4.3, 2.5, 13], [4.3, 2.5, 15.6], 0.28, C.metal)
  s.rod([4.3, 2.5, 5.6], [4.3, 2.5, 9.6], 0.28, C.metal)
}
const vending: Draw = (s) => {
  const front = marks({ R: [[3.2, 5.2, 16, 25, C.dark], [3.6, 4.8, 21.4, 24, { flat: C.mint }], [3.6, 4.8, 18.8, 20, C.yellow], [3.9, 4.5, 16.8, 18, C.metal], [-4.6, 2, 3.4, 8, LINE(C.coral)], [-4.1, 1.5, 4, 7.4, C.dark]] })
  s.box(-4, -6, 0, 8, 12, 32, C.coral, { r: 0.6, cut: [[2.2, -5, 11, 3, 7.4, 16.4]], tex: (x, y, z, n) => {
    if (x < 3 && n[0] > 0.8) return { flat: '#fff0d2' }
    if (z > 28.4 && z < 30.6 && n[2] < 0.5) return C.cream
    return front(x, y, z, n)
  } })
  const cans = [C.sky, C.yellow, C.mint, C.pink, C.lav]
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 3; i++) s.cyl(3.1, -3.7 + i * 2.4, 11.6 + r * 5.3, 0.78, 4, cans[(r * 2 + i) % 5], { round: 0.2 })
}
const serverRack: Draw = (s) => {
  const slot = '#6b6480'
  s.box(-5, -4, 0, 10, 8, 32, C.dark, { r: 0.45, tex: (x, y, z, n) => {
    if (n[0] > 0.8) {
      const u = (z - 2) % 5
      if (z < 2 || z > 31 || Math.abs(y) > 3.4) return null
      if (u > 4.2) return '#332c42'
      if (y < -1.6) {
        if (u < 1.4 || u > 2.9) return slot
        if (y > -3.1 && y < -2.5) return { flat: '#8fe0c4' }
        return y > -2.3 && y < -1.75 ? { flat: Math.floor(z / 5) % 2 ? C.yellow : '#8fe0c4' } : slot
      }
      return (y * 1.25 + 8) % 1 < 0.44 && u > 0.8 && u < 3.5 ? '#3a334a' : slot
    }
    return n[1] > 0.8 && x > -3.6 && x < 3.6 && z > 22 && z < 29 && z % 2 < 0.9 ? '#332c42' : null
  } })
  s.rod([2.5, 4.1, 20], [3.6, 4.2, 12], 0.24, C.yellow)
  s.rod([3.6, 4.2, 12], [2.6, 4.1, 5], 0.24, C.yellow)
}

// ── 놀이·휴식 ──
const cafeTable: Draw = (s) => {
  const stool = (y: number) => {
    s.cyl(0, y, 0, 2.1, 1, C.woodD, { round: 0.3 })
    s.cyl(0, y, 1, 0.5, 7.5, C.wood)
    s.cyl(0, y, 8, 2.9, 1.2, C.wood)
    s.cyl(0, y, 9, 2.8, 2.6, C.mint, { round: 0.5 })
  }
  stool(-15.8)
  stool(15.8)
  s.cyl(0, 0, 0, 3.4, 1.2, C.woodD, { round: 0.35 })
  s.cyl(0, 0, 1, 0.8, 13, C.wood)
  s.cyl(0, 0, 13.4, 7.8, 2, C.wood, { round: 0.35, tex: (x, y, _z, n) => (n[2] > 0.8 && Math.hypot(x, y) > 6.7 && Math.hypot(x, y) < 6.95 ? mix(C.wood, '#70483c', 0.2) : null) })
  cup(s, -1.2, 4.4, 15.4, C.coral, 1.1)
  cup(s, 3.2, -3.6, 15.4, C.sky, 1.1)
  s.cyl(0.8, 0.4, 15.4, 2.2, 0.8, C.paper)
  for (const [x, y] of [[0, 0], [1.7, 0.2], [0.7, 1.4]]) s.cyl(x, y, 16, 0.85, 1.1, '#d9a566')
}
const sofa: Draw = (s) => {
  for (const [x, y] of [[-4.6, -12.4], [3.4, -12.4], [3.4, 11.2], [-4.6, 11.2]]) s.box(x, y, 0, 1.2, 1.2, 2, C.wood, { r: 0.1 })
  s.box(-5, -13, 1.4, 10, 26, 5.4, C.navy, { r: 0.8 })
  s.box(-5, -13, 3, 3.4, 26, 13, C.navy, { r: 1.3 })
  s.box(-5, -13, 3, 10, 2.7, 8.4, C.navy, { r: 1.1 })
  s.box(-5, 10.3, 3, 10, 2.7, 8.4, C.navy, { r: 1.1 })
  const seat = '#6b77a6'
  s.box(-2, -10.3, 6, 7, 10.3, 3, seat, { r: 0.75 })
  s.box(-2, 0, 6, 7, 10.3, 3, seat, { r: 0.75 })
  s.box(-1.7, 4.4, 8.6, 2.1, 5, 7, C.yellow, { r: 0.95 })
}
const massage: Draw = (s) => {
  s.box(-5.6, -4.6, 0, 11, 9.2, 3, C.dark, { r: 0.6 })
  s.box(4.6, -2.8, 0.6, 2.3, 5.6, 6.4, C.lav, { r: 0.75 })
  s.box(-3.4, -3, 3, 8.8, 6, 5, C.lav, { r: 0.85 })
  for (let i = 0; i < 3; i++) s.box(-5.4 + (i ? 0 : 0.4), -3, 7 + i * 5.2, 3.2, 6, 5.8, C.lav, { r: 1.05 })
  s.box(-3.2, -1.9, 18.6, 1.5, 3.8, 4, C.cream, { r: 0.65 })
  s.box(-4, -5, 2.4, 8.6, 2.1, 8.6, C.dark, { r: 0.85 })
  s.box(-4, 2.9, 2.4, 8.6, 2.1, 8.6, C.dark, { r: 0.85 })
  s.box(1.4, 3.2, 10.4, 2, 1.4, 1, C.mintL, { r: 0.2 })
}
const whiteboard: Draw = (s) => {
  for (const y of [-9, 8]) {
    s.box(-1.8, y, 0.8, 3.6, 0.9, 1.1, C.metal, { r: 0.2 })
    s.box(-0.5, y, 1, 0.9, 0.9, 10, C.metal, { r: 0.2 })
    for (const x of [-1.4, 1.4]) s.ball(x, y + 0.45, 1, 0.42, 0.42, 0.42, C.dark)
  }
  const ink = '#6b6f9c'
  s.box(-0.7, -11, 9.5, 1.3, 22, 18, C.metal, { r: 0.35, tex: marks({ R: [
    [-10.2, 10.2, 11, 26.2, C.paper], [-8.6, -4.6, 18, 23, ink], [-8.1, -5.1, 18.8, 22.2, C.yellow], [-4.6, -2, 20.1, 20.9, ink], [-2, 2, 18, 23, ink], [-1.5, 1.5, 18.8, 22.2, C.mint], [2, 4.6, 20.1, 20.9, ink], [4.6, 8.6, 18, 23, ink], [5.1, 8.1, 18.8, 22.2, C.pink], [-8.6, 0, 14.8, 15.6, '#c9bfc6'], [-8.6, 4, 13, 13.8, '#c9bfc6'],
  ] }) })
  s.box(0.4, -5, 9.6, 1.2, 10, 0.9, C.white, { r: 0.15 })
  s.rod([1, -3.8, 11], [1, -1.6, 11], 0.3, C.coral)
  s.rod([1, -0.8, 11], [1, 1.4, 11], 0.3, C.navy)
  s.rod([1, 2.2, 11], [1, 4.2, 11], 0.3, C.mint)
}
const beanbag: Draw = (s) => {
  const seam: Tex = (x, y, z) => (z > 3 && (Math.abs(Math.atan2(y, x) - 0.05) < 0.05 || Math.abs(Math.atan2(y, x) - 1.5) < 0.05) ? mix(C.mint, '#200f21', 0.25) : null)
  s.merge(() => {
    s.ball(0, 0, 5.4, 5.8, 5.8, 3, C.mint, { cutZ: 0, tex: seam })
    s.ball(-1.5, -1.5, 9, 4.3, 4.3, 3, C.mint, { tex: seam })
  })
  s.rod([-1.9, -1.9, 16], [-1.9, -1.9, 17.6], 0.55, C.mintL)
}
const arcade: Draw = (s) => {
  const face = marks({ L: [[-3.4, 3.4, 27.6, 30.8, C.pink], [-2.4, 2.4, 28.7, 29.7, C.paper], [-2, 2, 3, 8, LINE(C.navyD)], [-1.4, 1.4, 3.8, 7.2, C.yellow]], R: [[-3, 0.4, 8, 24, C.coral], [-2.2, -0.4, 11, 21, C.yellow]] })
  s.box(-4, -4, 0, 8, 5.4, 32, C.navyD, { r: 0.4, cut: [[-3.2, 0.4, 15.4, 6.4, 3, 11]], tex: (x, y, z, n) => {
    if (n[1] > 0.8 && y < 1) {
      const u = Math.abs(Math.round(x * 1.6))
      const v = Math.round((z - 21.4) * 0.8)
      const cloud = (u <= 3 && v >= -1 && v <= 1) || (u <= 1 && v === 2)
      return { flat: cloud ? (v === 0 && u === 1 ? C.navyD : C.paper) : z < 17.6 ? C.mint : '#7b74b8' }
    }
    return face(x, y, z, n)
  } })
  s.box(-4, 0.6, 10.5, 8, 3.4, 4, C.navy, { r: 0.45 })
  s.rod([-2, 2.4, 14.5], [-2, 2.4, 17], 0.24, C.metal)
  s.ball(-2, 2.4, 18, 0.62, 0.62, 0.62, C.coral)
  for (const [x, y, c] of [[0.6, 2, C.yellow], [2, 2, C.mint], [1.3, 3.2, C.pink]] as const) s.cyl(x, y, 14.3, 0.5, 0.9, c)
}

// ── 러그 ──
const mod = (a: number, b: number) => ((a % b) + b) % b
const RUG_OUT = (c: string) => mix(c, '#200f21', 0.4)
const rug = (border: string, tex: (x: number, y: number, e: number) => string): Draw => (s) => {
  s.box(-18, -21, 0, 36, 42, 0.5, border, { r: 0.05, flat: true, tex: (x, y) => {
    const e = Math.min(18 - Math.abs(x), 21 - Math.abs(y))
    return e < 0.25 ? RUG_OUT(border) : tex(x, y, e)
  } })
  for (let x = -17.6; x < 17.6; x += 1.5) for (const y of [-22, 21]) s.box(x, y, 0, 0.75, 1, 0.4, C.cream, { r: 0, flat: true })
}
const rugs: Record<string, Draw> = {
  rug_navy: rug('#4b5682', (_x, _y, e) => ((e > 2 && e < 2.8) || (e > 4 && e < 4.5) ? C.cream : e < 2 ? '#414b75' : '#4b5682')),
  rug_mint: rug('#8fcdb9', (_x, y) => (mod(y + 21, 7) < 3.5 ? '#8fcdb9' : C.mintL)),
  rug_lavender: rug('#9485bd', (x, y, e) => {
    if (e < 1.8) return '#9485bd'
    if (e < 2.4) return C.cream
    const k = Math.max(Math.abs(mod(x, 8) - 4), Math.abs(mod(y + 1, 8) - 4))
    return k < 1.3 ? C.cream : k > 3.4 ? '#c6bbe0' : '#b9add8'
  }),
  rug_check: rug('#8fb0d8', (x, y, e) => {
    if (e < 1.2) return '#8fb0d8'
    const a = mod(x, 8) < 4
    const b = mod(y, 8) < 4
    return a && b ? '#8fb0d8' : a || b ? '#b4cbe4' : '#e3e9ea'
  }),
  rug_round: (s) => {
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2
      s.rod([Math.cos(a) * 18.8, Math.sin(a) * 18.8, 0], [Math.cos(a) * 19.7, Math.sin(a) * 19.7, 0], 0.22, C.cream, { flat: true })
    }
    s.cyl(0, 0, 0, 19, 0.5, '#5e978b', { round: 0.05, flat: true, tex: (x, y) => {
      const r = Math.hypot(x, y)
      return r > 18.7 ? RUG_OUT('#5e978b') : r > 17 ? '#5e978b' : r > 12.5 ? C.mintL : r > 7.5 ? '#8fcdb9' : '#eef5ec'
    } })
  },
}

// ── 책상 소품 ──
const miniCactus: Draw = (s) => {
  pot(s, 1.35, 3, C.paper)
  s.ball(0, 0, 7.4, 1.6, 1.6, 1.6, C.leaf, { tex: (x, y, z) => {
    const k = Math.atan2(y, x) * 2.4
    return Math.abs(k - Math.round(k)) < 0.16 ? (z % 2 < 0.9 ? C.paper : C.leafD) : null
  } })
  s.ball(0.2, 0.2, 11.4, 0.75, 0.75, 0.5, C.pink)
}
const bookStack: Draw = (s) => {
  const book = (x: number, y: number, z: number, c: string) => s.box(x, y, z, 3.2, 4.4, 2.1, c, { r: 0.15, tex: (_x, _y, pz, n) => (n[1] > 0.8 && pz > z + 0.5 && pz < z + 1.6 ? C.paper : null) })
  book(-1.6, -2.2, 0, C.navy)
  book(-1.3, -2, 2.1, C.mint)
  book(-1.8, -2.4, 4.2, C.coral)
}
const deskFan: Draw = (s) => {
  s.cyl(0, 0, 0, 1.5, 1.2, C.white, { round: 0.4 })
  s.rod([0, 0, 1], [0, 0, 5], 0.34, C.metal)
  s.plate(0, 0, 9.6, disc(2.1), 0.9, C.mint, (u, v) => {
    const r = Math.hypot(u, v)
    return r < 0.45 ? C.yellow : r > 1.7 ? null : Math.cos(Math.atan2(v, u) * 3 + r * 0.8) > 0.1 ? C.mintL : '#5e978b'
  })
}
const lampBasic: Draw = (s) => {
  s.cyl(0, 0, 0, 1.5, 1, C.white, { round: 0.35 })
  s.rod([0, 0, 1], [0, 0, 8.5], 0.3, C.metal)
  s.cyl(0, 0, 8, 2.1, 5.6, C.white, { r2: 1.05, round: 0.4, tex: (_x, _y, z) => (z < 9 ? C.yellow : z < 10.2 ? C.glow : null) })
}
const lampBrass: Draw = (s) => {
  const brass = '#c79a55'
  s.cyl(0, 0, 0, 1.6, 1, brass, { round: 0.35 })
  s.rod([0, 0, 1], [-1, -0.4, 8], 0.32, brass)
  s.rod([-1, -0.4, 8], [0.8, 0.6, 14], 0.32, brass)
  s.ball(-1, -0.4, 8, 0.5, 0.5, 0.5, brass)
  s.cyl(1, 0.8, 10.4, 1.9, 4.6, C.navy, { r2: 0.75, round: 0.35, tex: (_x, _y, z) => (z < 11.3 ? C.glow : null) })
}
const lampMint: Draw = (s) => {
  s.cyl(0, 0, 0, 1.4, 1.8, C.wood, { round: 0.3 })
  s.ball(0, 0, 6.4, 2, 2, 2, '#a5dccb')
}

// ── 기념품 ──
const trophy = (c: string): Draw => (s) => {
  s.box(-1.5, -1.5, 0, 3, 3, 2.6, C.woodD, { r: 0.25, tex: marks({ R: [[-0.8, 0.8, 0.8, 1.9, C.yellow]], L: [[-0.8, 0.8, 0.8, 1.9, C.yellow]] }) })
  s.cyl(0, 0, 2.6, 0.95, 0.9, c)
  s.cyl(0, 0, 3.2, 0.34, 2.6, c)
  for (const k of [-1, 1]) {
    s.rod([1.1 * k, -1.1 * k, 11], [1.9 * k, -1.9 * k, 10], 0.28, c)
    s.rod([1.9 * k, -1.9 * k, 10], [0.6 * k, -0.6 * k, 7], 0.28, c)
  }
  s.cyl(0, 0, 5.4, 0.7, 6.8, c, { r2: 1.75, round: 0.3 })
}
const mementos: Record<string, Draw> = {
  m_mug: (s) => {
    s.rod([1, -1, 4.8], [1.9, -1.9, 4.2], 0.3, C.paper)
    s.rod([1.9, -1.9, 4.2], [1, -1, 1.8], 0.3, C.paper)
    s.cyl(0, 0, 0, 1.5, 6.2, C.paper, { r2: 1.6, round: 0.3, tex: (x, y, z, n) => {
      if (n[2] > 0.8) return Math.hypot(x, y) < 1.25 ? '#8a5a48' : null
      const a = Math.abs(Math.atan2(y, x) - 0.785)
      return (a < 0.5 && z > 2 && z < 3.4) || (a < 0.25 && z > 3 && z < 4.3) ? C.sky : null
    } })
  },
  m_star: (s) => {
    s.box(-1.4, -1.4, 0, 2.8, 2.8, 2, C.wood, { r: 0.25 })
    s.plate(0, 0, 7, star(2.3, 1.1), 0.9, C.yellow)
  },
  m_medal: (s) => {
    s.box(-1.3, -1.3, 0, 2.6, 2.6, 1.4, C.woodD, { r: 0.25 })
    s.plate(0, 0, 10.6, [[-1.4, 1.2], [1.4, 1.2], [0.5, -1.4], [-0.5, -1.4]], 0.5, C.coral, (u) => (Math.abs(u) < 0.35 ? C.paper : u < 0 ? C.navy : null))
    s.plate(0.1, 0.1, 5.4, disc(1.65), 0.8, C.yellow, (u, v) => (Math.hypot(u, v) > 1.2 ? null : Math.hypot(u, v) > 0.95 ? '#c79a45' : '#f8dc94'))
  },
  m_cal: (s) => {
    s.plate(0, 0, 5, [[-2, -1.9], [2, -1.9], [2, 1.9], [-2, 1.9]], 0.9, C.paper, (u, v) => {
      if (v > 0.9) return C.coral
      const a = Math.floor((u + 1.8) / 0.52)
      const b = Math.floor((v + 1.6) / 0.6)
      const on = mod(u + 1.8, 0.52) < 0.3 && mod(v + 1.6, 0.6) < 0.36 && a >= 0 && a < 7 && b >= 0 && b < 4
      return on ? (b === 1 ? C.mint : '#b9aeb8') : null
    })
    for (const k of [-0.8, 0.8]) s.rod([k, -k, 9], [k, -k, 11], 0.22, C.metal)
  },
  m_silver: trophy('#c9c6d2'),
  m_gold: trophy('#f0c45c'),
  m_cloud: (s) => {
    s.cyl(0, 0, 0, 1.6, 1.8, C.woodD, { round: 0.3 })
    s.cyl(0, 0, 1.6, 0.3, 3, C.metal)
    s.merge(() => {
      for (const [u, v, r] of [[-1.5, 0, 0.95], [1.5, 0, 0.95], [-0.5, 0.85, 1.2], [0.8, 0.55, 1.05], [0, -0.1, 1]]) s.ball(u / 1.414, -u / 1.414, 7.2 + v * 2.45, r, r, r, C.yellow)
    })
  },
  r_lead: (s) => {
    s.cyl(0, 0, 0, 1.75, 4.6, C.glass, { r2: 1.1, round: 0.4, tex: (_x, _y, z) => (z < 2.8 ? '#8a5a48' : null) })
    s.cyl(0, 0, 4.6, 1, 0.8, C.wood)
    s.cyl(0, 0, 5.2, 0.8, 4.4, C.paper, { r2: 2.05, round: 0.2, tex: (x, y, _z, n) => (n[2] > 0.8 && Math.hypot(x, y) < 1.6 ? C.woodD : null) })
    s.rod([1.1, -1.1, 4], [1.9, -1.9, 2.4], 0.28, C.wood)
  },
  r_senior: (s) => {
    pot(s, 1.6, 3.4, C.pot)
    for (const [n, k, z, c] of [[7, 1.5, 5.2, '#8fb9a0'], [6, 0.95, 6.8, '#a9cdb0'], [4, 0.4, 8.2, C.pink]] as const)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + k
        s.ball(Math.cos(a) * k, Math.sin(a) * k, z, 0.95, 0.6, 0.45, c, { dir: [Math.cos(a), Math.sin(a), 0.7] })
      }
  },
  team_photo: (s) => {
    s.plate(0, 0, 4.6, [[-2.6, -1.8], [2.6, -1.8], [2.6, 1.8], [-2.6, 1.8]], 0.8, C.wood, (u, v) => {
      if (Math.abs(u) > 2.1 || Math.abs(v) > 1.35) return null
      for (const [x, h, c] of [[-1.25, '#573940', '#494666'], [0, '#40363b', '#96868c'], [1.25, '#b97752', '#acb492']] as const) {
        const r = Math.hypot(u - x, v - 0.2)
        if (r < 0.36 && v < 0.36) return { flat: '#ffd6ba' }
        if (r < 0.62) return { flat: h }
        if (Math.abs(u - x) < 0.5 && v < -0.3) return { flat: c }
      }
      return { flat: v < -1.1 ? '#e6d3bd' : C.screen }
    })
  },
  t_flag: (s) => {
    s.cyl(-0.9, 0.9, 0, 1.4, 1.4, C.woodD, { round: 0.3 })
    s.rod([-0.9, 0.9, 1], [-0.9, 0.9, 14.6], 0.26, C.wood)
    s.ball(-0.9, 0.9, 15, 0.45, 0.45, 0.45, C.yellow)
    s.plate(0.5, -0.5, 10.6, [[-1.8, 1.3], [2.4, 1.1], [1.6, 0], [2.4, -1.3], [-1.8, -1.2]], 0.45, C.coral, (u, v) => (Math.hypot(u + 0.2, v) < 0.5 + 0.22 * Math.cos(5 * (Math.atan2(v, u + 0.2) - 1.57)) ? C.yellow : null))
  },
}

const each = (m: Record<string, Draw>, front: number) => Object.fromEntries(Object.entries(m).map(([k, d]) => [k, [d, front] as [Draw, number]]))
/** 그림 이름 → [그리는 함수, 겹침 순서용 앞쪽 끝(x+y)] */
export const ITEMS: Record<string, [Draw, number]> = {
  desk_fixed: [desk, 20],
  ...each({ lamp_basic: lampBasic, lamp_brass: lampBrass, lamp_mint: lampMint, mini_cactus: miniCactus, book_stack: bookStack, desk_fan: deskFan }, 0),
  ...each({ coffee_basic: water, coffee_capsule: capsule, coffee_espresso: espresso, coffee_tea: tea }, 9),
  ...each(rugs, -999),
  xmas_tree: [xmas, 8], sofa: [sofa, 9], cafe_table: [cafeTable, 10], floor_lamp: [floorLamp, 2], server_rack: [serverRack, 4], vending: [vending, 5],
  bookcase: [bookcase, 7], fridge: [fridge, 4], massage_chair: [massage, 7], cactus: [cactus, 2],
  ...each({ shelf_basic: shelfBasic, shelf_wood: shelfWood, shelf_glass: shelfGlass }, 16),
  whiteboard: [whiteboard, 0], beanbag: [beanbag, 0], arcade: [arcade, 4],
  ...each({ plant_basic: plantBasic, monstera, olive, palm }, 3),
  ...each(mementos, 0),
}
