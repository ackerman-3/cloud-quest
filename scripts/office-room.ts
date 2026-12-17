// 사무실 방·가구·벽 장식·기념품 그림 만들기
// 실행: npx tsx scripts/office-room.ts
//  → src/assets/office/*.png, src/data/officeSprites.ts
// 미리보기까지: npx tsx scripts/office-room.ts preview.png
// 모양은 scripts/office/furniture.ts(가구·기념품), wall.ts(벽 장식), 이 파일(방)에서 고친다.
import { writeFileSync } from 'node:fs'
import { drawAvatar, HEIGHT, WIDTH } from '../src/art/avatar'
import { mix, Raster } from '../src/art/raster'
import { CHARS } from '../src/data/characters'
import { blit, crop, K, png, Scene, type Sheet } from './office/engine'
import { C, ITEMS } from './office/furniture'
import { WALL } from './office/wall'

const OUT = 'src/assets/office'
/** PNG는 도트 하나를 3×3으로 키워 저장한다. 어떤 화면 크기로 줄여도 도트 굵기가 들쭉날쭉하지 않다 */
const DOT = 3

// 방 크기·투영 원점(방 좌표 단위). 저장된 배치가 이 값을 기준으로 하므로 바꾸지 않는다
const ROOM = { W: 432, H: 282, OX: 224, OY: 66, RX: 100, RY: 108, RH: 60, SHELF_H: 20, WIN: [12, 64, 20, 49] }
const { RX, RY, RH } = ROOM
const T = 3

// ── 방 ──
function drawRoom(): Sheet {
  const s = new Scene()
  // 마루: x 방향으로 긴 판자. 줄마다 엇갈리고 판마다 색이 조금씩 다르다
  const planks = ['#e6d3bd', '#e1ccb4', '#ead9c5', '#e4d0b9']
  s.box(-T, -T, -5, RX + T, RY + T, 5, '#e6d3bd', { r: 0, tex: (x, y, _z, n) => {
    if (n[2] < 0.5) return { flat: n[1] > 0.5 ? '#a98468' : '#8d6a56' }
    if (Math.min(x, y) < 1.6) return { flat: '#d0b79e' }
    const row = Math.floor(y / 6)
    const shift = x + (row % 2) * 12 + (row % 3) * 4
    const plank = Math.floor(shift / 24)
    let c = planks[(((row * 5 + plank * 3) % 4) + 4) % 4]
    const u = shift % 24
    const v = y % 6
    if (v < 0.26 || u < 0.26) c = '#d3bba2'
    else if (Math.abs(v - 2 - ((row + plank) % 3)) < 0.13 && u > 5 + ((plank * 7) % 6) && u < 11 + ((row * 5) % 7)) c = '#dac3a9'
    // 창으로 들어온 햇빛
    const at = y - x * 0.22
    const h = x * 0.95 + 8
    const sun = h > 23 && h < 46 && at > 18 && at < 58 && Math.abs(at - 29) > 0.9 && Math.abs(at - 47) > 0.9
    return { flat: sun ? mix(c, '#fff3d6', 0.5) : c }
  } })
  const wall = (side: 'L' | 'R') => {
    const L = side === 'L'
    const base = L ? '#f7ecdf' : '#eddccb'
    const stripe = L ? '#f1e4d4' : '#e6d3c0'
    const face = (u: number, z: number) => {
      const c = u % 8 < 0.5 ? stripe : base
      return { flat: u < 1.2 || z > RH - 1.4 ? mix(c, '#8f6468', 0.13) : c }
    }
    if (L)
      s.box(-T, -T, -5, T, RY + T, RH + 5, base, { r: 0, cut: [[-1.6, 12, 22, 4, 52, 25]], tex: (x, y, z, n) => {
        if (n[2] > 0.5 && z > RH - 1) return { flat: '#8a6f78' }
        if (n[1] > 0.5 && y > RY - 0.5) return { flat: '#6f5764' }
        if (x < -1 && n[0] > 0.5 && y > 11 && y < 65) return { flat: sky(y, z) }
        return n[0] > 0.5 ? face(y, z) : { flat: '#d9c5b8' }
      } })
    else
      s.box(-T, -T, -5, RX + T, T, RH + 5, base, { r: 0, tex: (x, _y, z, n) => {
        if (n[2] > 0.5 && z > RH - 1) return { flat: '#97798a' }
        if (n[0] > 0.5) return { flat: '#5c4756' }
        return face(x, z)
      } })
  }
  s.merge(() => {
    wall('L')
    wall('R')
  })
  // 걸레받이
  const skirt = (c: string, top: string) => (_x: number, _y: number, z: number, n: [number, number, number]) => ({ flat: n[2] > 0.5 ? top : z < 0.5 ? '#b5957f' : z > 3.4 ? top : c })
  s.box(0, 0, 0, 0.5, RY, 4, '#fdf6ec', { r: 0, tex: skirt('#fdf6ec', '#d2b9a6') })
  s.box(0, 0, 0, RX, 0.5, 4, '#e5d5c8', { r: 0, tex: skirt('#e9dace', '#c9ae9d') })
  // 창틀·창턱·커튼
  const fr = '#fdf6ec'
  s.merge(() => {
    for (const y of [11.6, 28.4, 46.4, 63.2]) s.box(-1.5, y, 21.4, 1.9, 1.2, 26.2, fr, { r: 0.1 })
    s.box(-1.5, 11.6, 46.4, 1.9, 52.8, 1.6, fr, { r: 0.1 })
    s.box(-1.5, 11.6, 34, 1.2, 52.8, 0.9, fr, { r: 0.1 })
  })
  s.box(-1.5, 11.2, 20.2, 2.8, 53.6, 1.5, C.wood, { r: 0.2 })
  for (const y0 of [12.4, 58.8])
    s.merge(() => {
      for (let i = 0; i < 5; i++) s.cyl(0.5, y0 + i * 1.2, 22, 0.75, 25, i % 2 ? '#f2cfc4' : '#ecc3b7', { round: 0.1 })
    })
  for (const y0 of [12.4, 58.8]) s.box(0, y0 - 0.8, 29, 1.5, 6.4, 1.3, C.yellow, { r: 0.2 })
  s.rod([0.6, 12, 48], [0.6, 64, 48], 0.35, C.wood)
  return s.render({ w: ROOM.W * K, h: ROOM.H * K, cx: ROOM.OX * K, cy: ROOM.OY * K, shadow: false })
}
/** 창밖: 4단 하늘, 구름, 남산과 타워, 빌딩 */
function sky(y: number, z: number): string {
  const hill = 22 + 13 * Math.exp(-(((y - 54) / 7.5) ** 2))
  if (Math.abs(y - 54) < 0.4 && z > 32 && z < 44) return '#8598b3'
  if (Math.abs(y - 54) < 1.3 && z > 38.5 && z < 41) return '#8598b3'
  const bld = [[13, 5, 12], [19, 4, 8], [24, 6, 15], [31, 4, 10], [36, 5, 13], [42, 4, 7], [46, 3, 9], [58, 5, 6]]
  for (const [i, [y0, w, h]] of bld.entries())
    if (y > y0 && y < y0 + w && z < 22 + h) {
      const a = (y - y0) % 2
      const b = (z - 22) % 3
      return a > 0.8 && a < 1.5 && b > 1.2 && b < 2.3 && (i + Math.floor(z / 3) + Math.floor(y / 2)) % 3 ? '#fbe7bd' : ['#9fb3cb', '#8ea4c0', '#b5c5d6'][i % 3]
    }
  if (z < hill) return '#a9bfce'
  for (const [cy, cz, r] of [[20, 41, 2.6], [23.4, 42.2, 2.4], [39, 43, 2], [41.6, 43.6, 1.8]]) {
    const d = ((y - cy) / (r * 1.5)) ** 2 + ((z - cz) / r) ** 2
    if (d < 1) return z < cz - r * 0.35 ? '#e6e3ea' : '#fffaf3'
  }
  return z > 42 ? '#a9cfe8' : z > 36 ? '#c3deee' : z > 30 ? '#dcebf0' : '#f8e9dc'
}

// ── 만들기 ──
const sprites: Record<string, { w: number; h: number; ax: number; ay: number; front: number }> = {}
const sheets: Record<string, Sheet> = {}
const save = (name: string, s: Sheet, front: number) => {
  sheets[name] = s
  sprites[name] = { w: s.w / K, h: s.h / K, ax: s.cx / K, ay: s.cy / K, front }
  writeFileSync(`${OUT}/${name}.png`, png(s, DOT))
}
for (const [name, [w, h, draw]] of Object.entries(WALL)) {
  const g = new Raster(w, h)
  draw(g)
  save(name, { w, h, data: g.data, cx: w / 2, cy: h }, 0)
}
for (const [name, [draw, front]] of Object.entries(ITEMS)) {
  const s = new Scene()
  draw(s)
  save(name, crop(s.render({ shadow: !name.startsWith('rug'), silhouette: !name.startsWith('rug') })), front)
}
const room = drawRoom()
writeFileSync(`${OUT}/room.png`, png(room, DOT))
writeFileSync(
  'src/data/officeSprites.ts',
  `// 자동 생성 파일: scripts/office-room.ts 와 scripts/office/ 를 고친 뒤 npx tsx scripts/office-room.ts 로 다시 만드세요.
// 방 크기와 투영 원점, 그림별 크기(w,h)와 기준점(ax,ay: 바닥 중심이 그림에서 놓이는 위치). 단위는 방 좌표(그림 2도트 = 1)
export const ROOM = ${JSON.stringify(ROOM)}
export const SPRITES: Record<string, { w: number; h: number; ax: number; ay: number; front: number }> = {
${Object.entries(sprites).map(([k, v]) => `  ${k}: { w: ${v.w}, h: ${v.h}, ax: ${v.ax}, ay: ${v.ay}, front: ${v.front} },`).join('\n')}
}
`,
)
console.log(`방 ${room.w}×${room.h}도트, 그림 ${Object.keys(sprites).length}개`)

// ── 미리보기 ──
if (process.argv[2]) {
  const pv: Sheet = { ...room, data: room.data.map((v) => v || 0xffe5eff6) }
  const layout: [string, number, number, number?][] = [
    ['rug_navy', 40, 50], ['monstera', 8, 8], ['coffee_espresso', 28, 10], ['shelf_wood', 60, 5], ['server_rack', 90, 9], ['desk_fixed', 8, 38], ['lamp_brass', 3, 27, 15], ['bookcase', 5, 92],
    ['vending', 94, 32], ['sofa', 78, 58], ['cafe_table', 54, 86], ['floor_lamp', 92, 80], ['arcade', 24, 94], ['plant_basic', 6, 72], ['beanbag', 84, 94],
    ['m_gold', 52, 5, 20], ['team_photo', 60, 5, 20], ['t_flag', 68, 5, 20],
  ]
  const put = (s: Sheet, x: number, y: number, z = 0) => blit(pv, s, (ROOM.OX + 2 * x - 2 * y) * K - s.cx, (ROOM.OY + x + y - z) * K - s.cy)
  const things: [number, () => void][] = layout.map(([n, x, y, z]) => [x + y + (z ? 20 : sprites[n].front), () => put(sheets[n], x, y, z)])
  for (const [id, x, y] of [['boan', 22, 58], ['server', 60, 32], ['coding', 48, 56]] as const) {
    const a = drawAvatar(CHARS[id])
    things.push([x + y, () => put({ w: WIDTH, h: HEIGHT, data: a.data, cx: 30, cy: 84 }, x, y)])
  }
  for (const [n, u, z] of [['neon', 60, 34], ['frame_city', 34, 34], ['clock', 82, 36], ['board_basic', 14, 36]] as const) {
    const g = sheets[n]
    for (let x = 0; x < g.w; x++)
      for (let y = 0; y < g.h; y++) {
        const v = g.data[y * g.w + x]
        const X = (ROOM.OX + 2 * u) * K - g.w / 2 + x
        const Y = Math.round((ROOM.OY + u - z) * K - g.h + y + (x - g.w / 2) / 2)
        if (v) pv.data[Y * pv.w + X] = v
      }
  }
  for (const [, draw] of things.sort((a, b) => a[0] - b[0])) draw()
  writeFileSync(process.argv[2], png(pv, 2))
}
