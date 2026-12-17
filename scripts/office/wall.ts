// 벽 장식: 앞에서 본 그림. 화면에서 벽 기울기에 맞춰 비스듬히 붙인다(Office.tsx SKEW).
// 크기는 예전 그림의 2배(방 좌표 1칸 = 2도트)라서 벽에서 차지하는 자리는 그대로다.
import { mix, Raster } from '../../src/art/raster'
import { C } from './furniture'

const edge = (c: string) => mix(c, '#200f21', 0.64)
/** 액자·판: 외곽선 + 왼쪽 위 밝은 선 + 오른쪽 아래 그늘. 안쪽 t도트는 틀 */
function frame(g: Raster, w: number, h: number, c: string, inner?: string, t = 3) {
  g.rect(0, 0, edge(c), w, h)
  g.rect(1, 1, c, w - 2, h - 2)
  g.rect(1, 1, mix(c, '#fff8ea', 0.4), w - 2, 1)
  g.rect(1, 1, mix(c, '#fff8ea', 0.4), 1, h - 2)
  g.rect(1, h - 2, mix(c, '#33182f', 0.3), w - 2, 1)
  g.rect(w - 2, 1, mix(c, '#33182f', 0.3), 1, h - 2)
  if (!inner) return
  g.rect(t, t, mix(c, '#200f21', 0.4), w - 2 * t, h - 2 * t)
  g.rect(t + 1, t + 1, inner, w - 2 * t - 2, h - 2 * t - 2)
}
const circle = (x: number, y: number, r: number) => `M${x - r} ${y} Q${x - r} ${y - r} ${x} ${y - r} Q${x + r} ${y - r} ${x + r} ${y} Q${x + r} ${y + r} ${x} ${y + r} Q${x - r} ${y + r} ${x - r} ${y}Z`

export const WALL: Record<string, [number, number, (g: Raster) => void]> = {
  board_basic: [56, 26, (g) => {
    frame(g, 56, 26, C.wood, '#d6ab7c', 2)
    for (let i = 0; i < 26; i++) g.rect(4 + ((i * 17) % 48), 4 + ((i * 7) % 18), '#c4966a')
    for (const [x, y, w, h, c, dy] of [[5, 4, 10, 8, C.yellow, 1], [18, 5, 11, 8, C.sky, 0], [32, 4, 9, 9, C.pink, 1], [43, 6, 8, 7, C.paper, 0], [7, 14, 12, 8, C.paper, 0], [23, 15, 10, 7, C.mintL, 1], [37, 15, 12, 7, C.yellow, 0]] as const) {
      g.rect(x + 1, y + 1, '#b18359', w, h)
      g.rect(x, y, c, w, h)
      g.rect(x + 2, y + 3, mix(c, '#4a2440', 0.35), w - 4)
      g.rect(x + 2, y + 5, mix(c, '#4a2440', 0.35), w - 6)
      g.rect(x + (w >> 1), y - dy, C.coral, 2, 2)
    }
  }],
  clock: [30, 30, (g) => {
    g.fill(circle(15, 15, 14.6), C.navy, edge(C.navy), 1)
    g.line('M5 10 Q8 4 14 3', mix(C.navy, '#fff8ea', 0.4), 1.2)
    g.fill(circle(15, 15, 11), C.paper, edge(C.navy), 1)
    for (const [x, y, w, h] of [[14, 6, 2, 3], [14, 21, 2, 3], [6, 14, 3, 2], [21, 14, 3, 2]]) g.rect(x, y, C.dark, w, h)
    g.line('M15 15 L15 8', C.dark, 1.8)
    g.line('M15 15 L20 17', C.dark, 1.8)
    g.line('M15 15 L10 20', C.coral, 1)
    g.rect(14, 14, C.coral, 2, 2)
  }],
  frame_city: [52, 36, (g) => {
    frame(g, 52, 36, C.wood, '#f4c6a0', 4)
    for (const [y, h, c] of [[5, 6, '#8f84b0'], [11, 6, '#b98fae'], [17, 6, '#d99aa6'], [23, 8, '#f4c6a0']] as const) g.rect(5, y, c, 42, h)
    g.clip('M5 5 L47 5 L47 31 L5 31Z', () => {
      g.fill(circle(35, 21, 5), '#ffe2ae')
      for (const [x, w, h] of [[5, 6, 12], [12, 8, 19], [21, 6, 10], [27, 5, 15], [33, 8, 9], [41, 6, 16]]) {
        g.rect(x, 31 - h, '#6a5580', w, h)
        g.rect(x, 31 - h, '#83709a', 1, h)
        for (let y = 33 - h; y < 30; y += 3) for (let i = 2; i < w - 1; i += 3) if ((x + y + i) % 4) g.rect(x + i, y, '#ffdf9a')
      }
    })
  }],
  cert: [40, 30, (g) => {
    frame(g, 40, 30, C.navyD, C.paper, 3)
    g.rect(10, 6, C.navy, 20, 2)
    for (const [x, y, w] of [[8, 11, 24], [8, 14, 24], [8, 17, 14]]) g.rect(x, y, '#c9bfc6', w)
    g.fill('M25 21 L30 21 L31 27 L28 25 L25 27Z', C.coral)
    g.fill(circle(28, 19, 4), C.yellow, '#b58a45', 1)
    g.rect(26, 17, '#fff0c4', 2)
  }],
  poster: [36, 50, (g) => {
    frame(g, 36, 50, C.paper)
    g.rect(2, 2, C.navy, 32, 7)
    g.rect(5, 5, C.paper, 16)
    g.rect(5, 13, '#dfe6f1', 26, 28)
    g.line('M12 19 L24 19 M12 19 L12 33 M24 19 L24 33 M12 33 L24 33', '#8a86a8', 1)
    for (const [x, y, c] of [[8, 15, C.yellow], [20, 15, C.mint], [8, 29, C.lav], [20, 29, C.coral]] as const) {
      g.rect(x, y, edge(c), 9, 9)
      g.rect(x + 1, y + 1, c, 7, 7)
      g.rect(x + 2, y + 2, mix(c, '#fff8ea', 0.5), 3)
    }
    g.rect(5, 44, '#c9bfc6', 16)
    g.fill('M35 41 L35 49 L27 49Z', '#e3d8d0', '#b9a9ad', 1)
  }],
  wall_plant: [36, 52, (g) => {
    for (const [x, y1, k] of [[7, 42, 0], [14, 51, 1], [22, 37, 2], [29, 47, 3]])
      for (let y = 20; y < y1; y += 4) {
        const s = ((y >> 2) + k) % 2
        g.rect(x, y, C.leafD, 1, 4)
        const c = k % 2 ? C.leafL : C.leaf
        g.fill(`M${x} ${y} L${x + (s ? 4 : -4)} ${y + 1} L${x + (s ? 3 : -3)} ${y + 4} L${x} ${y + 3}Z`, c, edge(C.leaf), 0.6)
      }
    for (const [x, y, r, c] of [[12, 6, 4.5, C.leafD], [24, 6, 4.5, C.leafD], [18, 4.5, 4.5, C.leaf], [14, 8, 3.4, C.leafL], [23, 8, 3, C.leafL]] as const) g.fill(circle(x, y, r), c, edge(C.leaf), 1)
    g.fill('M8 9 L28 9 L26 18 L10 18Z', C.white, edge(C.white), 1)
    g.rect(10, 10, C.paper, 16)
    g.rect(23, 11, mix(C.white, '#4a2440', 0.2), 3, 6)
    g.rect(0, 18, edge(C.wood), 36, 4)
    g.rect(1, 19, C.wood, 34, 2)
    g.rect(1, 19, C.woodL, 34)
  }],
  neon: [64, 34, (g) => {
    frame(g, 64, 34, '#3a3350')
    const cloud = 'M16 24 Q9 24 9 18 Q9 12 16 12 Q18 5 27 5 Q34 5 37 10 Q46 7 49 14 Q56 14 55 20 Q54 24 49 24Z'
    g.line(cloud, '#6d4a6c', 4.6)
    g.line(cloud, '#f2a9b8', 2.6)
    g.line(cloud, '#ffe3e6', 1)
    g.line('M18 29 L46 29', '#4f6e70', 3.4)
    g.line('M18 29 L46 29', '#a8e6d2', 1.4)
    g.rect(26, 15, '#ffe7ac', 2, 3)
    g.rect(36, 15, '#ffe7ac', 2, 3)
    g.line('M30 19 Q32 21 34 19', '#ffe7ac', 1)
  }],
  wall_tv: [68, 42, (g) => {
    frame(g, 68, 42, C.dark, '#3a3d63', 2)
    g.rect(4, 4, '#4b5080', 60, 5)
    g.rect(6, 6, C.paper, 14)
    g.rect(52, 5, C.coral, 4, 3)
    g.rect(58, 5, C.mint, 4, 3)
    ;[9, 15, 11, 20, 13, 17].forEach((h, i) => {
      g.rect(7 + i * 5, 37 - h, i % 2 ? C.sky : '#8fd6bf', 3, h)
      g.rect(7 + i * 5, 37 - h, C.paper, 3)
    })
    for (const y of [16, 23, 30]) g.rect(39, y, '#555a8a', 23)
    g.line('M39 33 L44 27 L49 29 L54 19 L58 22 L62 13', C.yellow, 1.6)
    for (const [x, y] of [[43, 26], [53, 18], [61, 12]]) g.rect(x, y, C.paper, 2, 2)
  }],
  world_map: [60, 34, (g) => {
    frame(g, 60, 34, C.wood, '#dce8e6', 3)
    const land = '#9db48f'
    for (const d of ['M8 8 L18 7 L21 11 L17 14 L15 18 L11 15Z', 'M15 19 L20 20 L19 27 L16 29Z', 'M27 8 L33 7 L33 12 L28 13Z', 'M28 15 L35 15 L36 20 L32 27 L29 21Z', 'M35 7 L50 7 L53 12 L47 17 L43 20 L40 15 L35 13Z', 'M46 22 L53 22 L54 27 L47 27Z']) g.fill(d, land, '#7c9676', 0.8)
    for (const [x, y, c] of [[14, 10, C.coral], [30, 9, C.yellow], [49, 12, C.coral]] as const) {
      g.rect(x, y, edge(c), 3, 3)
      g.rect(x, y, c, 2, 2)
    }
  }],
  calendar_wall: [26, 32, (g) => {
    frame(g, 26, 32, C.paper)
    g.rect(1, 2, C.coral, 24, 7)
    g.rect(6, 5, C.paper, 14)
    for (const x of [5, 12, 19]) g.rect(x, 0, C.metal, 2, 4)
    for (let y = 12; y < 28; y += 4) for (let x = 4; x < 22; x += 4) g.rect(x, y, '#b9aeb8', 2, 2)
    g.line(circle(17, 21, 3), C.coral, 1.2)
  }],
}
